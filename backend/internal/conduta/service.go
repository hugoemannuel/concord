package conduta

import (
	"context"
	"errors"
	"fmt"
	"log"
	"strings"
	"unicode/utf8"

	"gin-quickstart/backend/internal/permission"
)

type store interface {
	Create(ctx context.Context, r NewRecord) (string, error)
	ListByServer(ctx context.Context, serverID string, limit int) ([]ServerRecord, error)
	ListVisibleByUser(ctx context.Context, userID string, limit int) ([]HistoryEntry, error)
	CountVisible(ctx context.Context, userIDs []string) (map[string]int, error)
	Find(ctx context.Context, id string) (*Record, error)
	Delete(ctx context.Context, id string) error
	Hide(ctx context.Context, id, by string) (bool, error)
	ProofOwner(ctx context.Context, proofID string) (*ProofOwner, error)
}

// Perms lê as permissões de alguém no servidor (permission.Service).
type Perms interface {
	ServerPerms(ctx context.Context, serverID, userID string) (int64, error)
}

// Moderator bane e expulsa com as regras de sempre: permissão, hierarquia,
// auditoria e eventos (server.Moderation).
type Moderator interface {
	Ban(ctx context.Context, serverID, actorID, targetID, reason string) error
	Kick(ctx context.Context, serverID, actorID, targetID string) error
}

// PendingRequests diz se há pedido de entrada pendente (joinrequest.Repository).
type PendingRequests interface {
	// PendingRequester: quem fez o pedido, se ele é do servidor e está pendente.
	PendingRequester(ctx context.Context, serverID, requestID string) (string, bool, error)
	HasPending(ctx context.Context, serverID, userID string) (bool, error)
}

// Files apaga as imagens de prova do disco (media.Store).
type Files interface {
	Remove(id string) error
}

type Service struct {
	store     store
	perms     Perms
	moderator Moderator
	requests  PendingRequests
	files     Files
}

func NewService(store store, perms Perms, moderator Moderator, requests PendingRequests, files Files) *Service {
	return &Service{store: store, perms: perms, moderator: moderator, requests: requests, files: files}
}

// actionPermission: a permissão que a ação pede.
func actionPermission(action string) (int64, error) {
	switch action {
	case ActionBan:
		return permission.BanMembers, nil
	case ActionKick:
		return permission.KickMembers, nil
	}
	return 0, ErrInvalidAction
}

// require: actorID tem todos os bits de want no servidor.
func (s *Service) require(ctx context.Context, serverID, actorID string, want int64) error {
	perms, err := s.perms.ServerPerms(ctx, serverID, actorID)
	if err != nil {
		return err
	}
	if !permission.Has(perms, want) {
		return permission.ErrMissingPermission
	}
	return nil
}

// CanReport confere a permissão da ação antes de o handler ler as provas
// (quem não modera não grava nada no disco). A hierarquia fica com o Moderator.
func (s *Service) CanReport(ctx context.Context, serverID, actorID, action string) error {
	want, err := actionPermission(action)
	if err != nil {
		return err
	}
	return s.require(ctx, serverID, actorID, want)
}

// validate confere o pedido e devolve o motivo sem espaços nas pontas.
func validate(r Report) (string, error) {
	if _, err := actionPermission(r.Action); err != nil {
		return "", err
	}
	reason := strings.TrimSpace(r.Reason)
	switch {
	case reason == "":
		return "", ErrReasonMissing
	case utf8.RuneCountInString(reason) > MaxReason:
		return "", ErrReasonTooLong
	case len(r.ProofIDs) == 0:
		return "", ErrNoProof
	case len(r.ProofIDs) > MaxProofs:
		return "", ErrTooManyProofs
	}
	return reason, nil
}

// Register bane ou expulsa por má conduta e grava o registro. Só vale para quem
// é membro agora e só grava se a moderação deu certo. A gravação não depende da
// conexão de quem pediu (a pessoa já saiu); se ela falhar, ErrRecordNotSaved.
func (s *Service) Register(ctx context.Context, r Report) (string, error) {
	reason, err := validate(r)
	if err != nil {
		return "", err
	}
	if err := s.requireMember(ctx, r.ServerID, r.TargetID); err != nil {
		return "", err
	}
	if err := s.moderate(ctx, r, reason); err != nil {
		return "", err
	}
	id, err := s.store.Create(context.WithoutCancel(ctx), NewRecord{
		UserID: r.TargetID, ServerID: r.ServerID, Action: r.Action,
		Reason: reason, CreatedBy: r.ActorID, ProofIDs: r.ProofIDs,
	})
	if err != nil {
		return "", fmt.Errorf("%w: %w", ErrRecordNotSaved, err)
	}
	return id, nil
}

// requireMember: o alvo é membro do servidor agora.
func (s *Service) requireMember(ctx context.Context, serverID, userID string) error {
	_, err := s.perms.ServerPerms(ctx, serverID, userID)
	if errors.Is(err, permission.ErrNotMember) {
		return ErrTargetNotMember
	}
	return err
}

func (s *Service) moderate(ctx context.Context, r Report, reason string) error {
	if r.Action == ActionBan {
		return s.moderator.Ban(ctx, r.ServerID, r.ActorID, r.TargetID, reason)
	}
	return s.moderator.Kick(ctx, r.ServerID, r.ActorID, r.TargetID)
}

// ServerRecords: os registros que o servidor fez (quem pode banir ou expulsar vê).
func (s *Service) ServerRecords(ctx context.Context, serverID, actorID string) ([]ServerRecord, error) {
	if !s.moderates(ctx, serverID, actorID) {
		return nil, s.denied(ctx, serverID, actorID)
	}
	return s.store.ListByServer(ctx, serverID, ServerListLimit)
}

// moderates: actorID pode banir ou expulsar no servidor.
func (s *Service) moderates(ctx context.Context, serverID, actorID string) bool {
	perms, err := s.perms.ServerPerms(ctx, serverID, actorID)
	return err == nil && perms&(permission.BanMembers|permission.KickMembers) != 0
}

// denied: o erro de quem não modera (não membro ou sem permissão).
func (s *Service) denied(ctx context.Context, serverID, actorID string) error {
	if _, err := s.perms.ServerPerms(ctx, serverID, actorID); err != nil {
		return err
	}
	return permission.ErrMissingPermission
}

// Withdraw retira um registro do servidor: some o registro e as imagens.
// Pede a mesma permissão de ver a lista (banir ou expulsar).
func (s *Service) Withdraw(ctx context.Context, serverID, actorID, recordID string) error {
	if !s.moderates(ctx, serverID, actorID) {
		return s.denied(ctx, serverID, actorID)
	}
	rec, err := s.store.Find(ctx, recordID)
	if err != nil {
		return err
	}
	if rec.ServerID != serverID {
		return ErrNotFound
	}
	if err := s.store.Delete(ctx, recordID); err != nil {
		return err
	}
	s.removeFiles(rec.ProofIDs)
	return nil
}

func (s *Service) removeFiles(ids []string) {
	for _, id := range ids {
		if err := s.files.Remove(id); err != nil {
			log.Printf("[conduta] apagar a prova %s: %v", id, err)
		}
	}
}

// RequestHistory: os registros visíveis de quem pediu para entrar, para quem
// aprova o pedido (Gerenciar servidor) e só enquanto ele está pendente.
func (s *Service) RequestHistory(ctx context.Context, serverID, actorID, requestID string) ([]HistoryEntry, error) {
	if err := s.require(ctx, serverID, actorID, permission.ManageServer); err != nil {
		return nil, err
	}
	userID, pending, err := s.requests.PendingRequester(ctx, serverID, requestID)
	if err != nil {
		return nil, err
	}
	if !pending {
		return nil, ErrNotFound
	}
	return s.store.ListVisibleByUser(ctx, userID, HistoryLimit)
}

// AuthorizeProof diz se viewerID pode ver a prova pelo servidor serverID: é o
// servidor que registrou (e a pessoa modera lá) ou a pessoa registrada tem pedido
// pendente em serverID e viewerID aprova pedidos. Qualquer recusa é ErrNotFound.
func (s *Service) AuthorizeProof(ctx context.Context, serverID, viewerID, proofID string) error {
	owner, err := s.store.ProofOwner(ctx, proofID)
	if err != nil {
		return err
	}
	if owner.ServerID == serverID && s.moderates(ctx, serverID, viewerID) {
		return nil
	}
	if owner.Hidden || s.require(ctx, serverID, viewerID, permission.ManageServer) != nil {
		return ErrNotFound
	}
	pending, err := s.requests.HasPending(ctx, serverID, owner.UserID)
	if err != nil {
		return err
	}
	if !pending {
		return ErrNotFound
	}
	return nil
}

// CountVisible: quantos registros visíveis cada pessoa tem (a lista de pedidos
// de entrada mostra o aviso de histórico).
func (s *Service) CountVisible(ctx context.Context, userIDs []string) (map[string]int, error) {
	if len(userIDs) == 0 {
		return map[string]int{}, nil
	}
	return s.store.CountVisible(ctx, userIDs)
}

// Hide oculta um registro abusivo (o time tech; sem tela por enquanto, ADR 0100).
// Os outros servidores deixam de vê-lo; o que registrou continua vendo, marcado.
func (s *Service) Hide(ctx context.Context, recordID, staffID string) error {
	ok, err := s.store.Hide(ctx, recordID, staffID)
	if err != nil {
		return err
	}
	if !ok {
		return ErrNotFound
	}
	return nil
}
