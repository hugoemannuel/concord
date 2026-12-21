package invitelink

import (
	"context"
	"errors"
	"fmt"
	"time"

	"gin-quickstart/backend/internal/audit"

	"github.com/google/uuid"
)

// Previews: a prévia guardada do convite (server.Service). Quem mexe no link
// manda esquecer.
type Previews interface {
	ForgetInvitePreviews(serverID string)
}

// AuditRecorder grava no registro de auditoria do servidor (audit.Recorder).
type AuditRecorder interface {
	Record(ctx context.Context, e audit.Event)
}

// CodeSource sorteia um código no formato do convite (server.NewTimedInviteCode).
type CodeSource func() string

// Service aplica as regras do link próprio e dos convites com validade. Quem
// chama já conferiu a permissão.
type Service struct {
	repo     *Repository
	previews Previews
	audit    AuditRecorder
	newCode  CodeSource
	now      func() time.Time
}

func NewService(repo *Repository, previews Previews, recorder AuditRecorder, newCode CodeSource) *Service {
	return &Service{repo: repo, previews: previews, audit: recorder, newCode: newCode, now: time.Now}
}

// Name: o link próprio do servidor.
func (s *Service) Name(ctx context.Context, serverID string) (Name, error) {
	row, err := s.repo.Name(ctx, serverID)
	return row.view(s.now()), err
}

// CheckName diz se o nome está livre para o servidor.
func (s *Service) CheckName(ctx context.Context, serverID, raw string) (Check, error) {
	name, err := CleanName(raw)
	if err != nil {
		return Check{Name: raw, Reason: nameReason(err)}, nil
	}
	taken, err := s.repo.NameTaken(ctx, serverID, name)
	if err != nil {
		return Check{}, err
	}
	if taken {
		return Check{Name: name, Reason: nameReason(ErrNameTaken)}, nil
	}
	return Check{Name: name, Available: true}, nil
}

// nameReason: o motivo que o app traduz.
func nameReason(err error) string {
	switch {
	case errors.Is(err, ErrInvalidName):
		return "invalid"
	case errors.Is(err, ErrReservedName):
		return "reserved"
	case errors.Is(err, ErrNameTaken):
		return "taken"
	}
	return ""
}

// SetName troca o link próprio; o nome antigo fica livre na hora. Com o limite
// de trocas, o Name volta junto do erro (quando dá para tentar de novo).
func (s *Service) SetName(ctx context.Context, serverID, actorID, raw string) (Name, error) {
	name, err := CleanName(raw)
	if err != nil {
		return Name{}, err
	}
	before, after, err := s.repo.SetName(ctx, serverID, name, s.now())
	if err == nil {
		s.nameChanged(ctx, serverID, actorID, before, name)
	}
	return after.view(s.now()), err
}

// ClearName tira o link próprio.
func (s *Service) ClearName(ctx context.Context, serverID, actorID string) (Name, error) {
	before, err := s.repo.ClearName(ctx, serverID)
	if err != nil {
		return Name{}, err
	}
	s.nameChanged(ctx, serverID, actorID, before, "")
	return s.Name(ctx, serverID)
}

func (s *Service) nameChanged(ctx context.Context, serverID, actorID, before, after string) {
	changes := audit.Diff(nil, "invite_name", before, after)
	if len(changes) == 0 {
		return
	}
	s.previews.ForgetInvitePreviews(serverID)
	s.audit.Record(ctx, linkEvent(serverID, actorID, audit.InviteName, "", changes))
}

// codeAttempts: sorteios antes de desistir (repetir é raríssimo).
const codeAttempts = 3

// CreateLink cria um convite com validade ou limite de usos.
func (s *Service) CreateLink(ctx context.Context, serverID, actorID string, opts Options) (*Link, error) {
	if !opts.valid() {
		return nil, ErrInvalidOptions
	}
	code, err := s.freeCode(ctx)
	if err != nil {
		return nil, err
	}
	link := &Link{ID: uuid.NewString(), Code: code, CreatedBy: actorID, MaxUses: opts.MaxUses, ExpiresAt: opts.expiry(s.now())}
	if err := s.repo.CreateLink(ctx, serverID, link); err != nil {
		return nil, err
	}
	s.audit.Record(ctx, linkEvent(serverID, actorID, audit.InviteLinkCreate, link.ID, []audit.Change{
		{Field: "invite_expires_in", After: opts.ExpiresIn},
		{Field: "invite_max_uses", After: opts.MaxUses},
	}))
	return link, nil
}

func (s *Service) freeCode(ctx context.Context) (string, error) {
	for range codeAttempts {
		code := s.newCode()
		used, err := s.repo.CodeInUse(ctx, code)
		if err != nil || !used {
			return code, err
		}
	}
	return "", errors.New("could not generate a unique invite link code")
}

// ActiveLinks: os convites que valem; creatorID vazio = os de todo mundo.
func (s *Service) ActiveLinks(ctx context.Context, serverID, creatorID string) ([]Link, error) {
	return s.repo.ActiveLinks(ctx, serverID, creatorID)
}

// DeleteLink revoga o convite; creatorID vazio = de qualquer pessoa.
func (s *Service) DeleteLink(ctx context.Context, serverID, linkID, actorID, creatorID string) error {
	if err := s.repo.DeleteLink(ctx, serverID, linkID, creatorID); err != nil {
		return fmt.Errorf("revogar convite: %w", err)
	}
	s.previews.ForgetInvitePreviews(serverID)
	s.audit.Record(ctx, linkEvent(serverID, actorID, audit.InviteLinkDelete, linkID, nil))
	return nil
}

// linkEvent: o código do convite nunca vai para o registro (quem lê o registro
// não é, por isso, quem pode convidar).
func linkEvent(serverID, actorID string, action audit.Action, linkID string, changes []audit.Change) audit.Event {
	return audit.Event{
		ServerID: serverID, ActorID: actorID, Action: action,
		TargetType: audit.TargetInvite, TargetID: linkID, Changes: changes,
	}
}
