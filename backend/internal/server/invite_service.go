package server

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/audit"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// Convites do Service: o direto a um amigo e o do código do link.

func (s *Service) InviteUser(ctx context.Context, serverID string, inviterID string, inviteeID string) error {
	if err := s.checkCanInvite(ctx, serverID, inviteeID); err != nil {
		return err
	}
	invite := &ServerInvite{
		ID:        uuid.New().String(),
		ServerID:  serverID,
		InviterID: inviterID,
		InviteeID: inviteeID,
	}
	if err := s.repository.CreateInvite(ctx, invite); err != nil {
		return err
	}
	record(ctx, s.audit, audit.Event{
		ServerID: serverID, ActorID: inviterID, Action: audit.InviteCreate,
		TargetType: audit.TargetMember, TargetID: inviteeID,
	})
	return nil
}

func (s *Service) checkCanInvite(ctx context.Context, serverID, inviteeID string) error {
	store := s.enterStore()
	if suspended, err := store.IsSuspended(ctx, serverID); err != nil {
		return err
	} else if suspended {
		return ErrServerSuspended
	}
	if banned, err := store.IsBanned(ctx, serverID, inviteeID); err != nil {
		return err
	} else if banned {
		return ErrBanned
	}
	return nil
}

func (s *Service) FindPendingInvite(ctx context.Context, serverID string, inviteeID string) (*ServerInvite, error) {
	return s.repository.FindPendingInvite(ctx, serverID, inviteeID)
}

func (s *Service) ListInvitesByInvitee(ctx context.Context, inviteeID string) ([]ServerInvite, error) {
	return s.repository.ListInvitesByInvitee(ctx, inviteeID)
}

func (s *Service) ListInvitesByServer(ctx context.Context, serverID string) ([]ServerInvite, error) {
	return s.repository.ListInvitesByServer(ctx, serverID)
}

func (s *Service) AcceptInvite(ctx context.Context, inviteID string, userID string) error {
	invite, err := s.repository.FindInviteByID(ctx, inviteID)
	if err != nil {
		return ErrInviteNotFound
	}

	if invite.InviteeID != userID {
		return ErrNotInvitee
	}

	if invite.Status != "pending" {
		return ErrInviteNotPending
	}

	if err := s.Admit(ctx, invite.ServerID, userID); err != nil {
		return err
	}
	return s.repository.UpdateInviteStatus(ctx, inviteID, "accepted")
}

// InviteCode devolve o código de convite do servidor, criando na primeira vez.
// Qualquer membro pode ver e compartilhar.
func (s *Service) InviteCode(ctx context.Context, serverID string, userID string) (string, error) {
	isMember, err := s.repository.IsMember(ctx, serverID, userID)
	if err != nil {
		return "", err
	}
	if !isMember {
		return "", ErrNotServerMember
	}

	code, err := s.repository.InviteCode(ctx, serverID)
	if err != nil || code != "" {
		return code, err
	}
	fresh, err := s.freeInviteCode(ctx)
	if err != nil {
		return "", err
	}
	if err := s.repository.SetInviteCodeIfMissing(ctx, serverID, fresh); err != nil {
		return "", err
	}
	return s.repository.InviteCode(ctx, serverID)
}

// JoinByCode coloca o usuário no servidor do código. Já sendo membro, só
// devolve o servidor (entrar de novo não é erro nem gasta uso).
func (s *Service) JoinByCode(ctx context.Context, rawCode string, userID string) (*Server, error) {
	target, err := s.resolveInvite(ctx, normalizeInviteCode(rawCode))
	if err == nil {
		err = s.admit(ctx, target.ServerID, userID, s.spendUse(ctx, target.LinkID))
	}
	if err != nil && !s.alreadyIn(ctx, target.ServerID, userID, err) {
		return nil, err
	}
	return s.repository.FindByID(ctx, target.ServerID)
}

// spendUse: o gasto do convite com validade (nil nos outros links).
func (s *Service) spendUse(ctx context.Context, linkID string) func(pgx.Tx) error {
	if linkID == "" {
		return nil
	}
	return func(tx pgx.Tx) error { return s.links.Spend(ctx, tx, linkID) }
}

// alreadyIn: a entrada falhou só porque a pessoa já está no servidor. O convite
// esgotado também cai aqui: no clique dobrado, o segundo pedido chega depois que
// o primeiro gastou o último uso.
func (s *Service) alreadyIn(ctx context.Context, serverID, userID string, err error) bool {
	if errors.Is(err, ErrAlreadyMember) {
		return true
	}
	if serverID == "" || !errors.Is(err, ErrInvalidCode) {
		return false
	}
	member, lookupErr := s.repository.IsMember(ctx, serverID, userID)
	return lookupErr == nil && member
}

func (s *Service) DeclineInvite(ctx context.Context, inviteID string, userID string) error {
	invite, err := s.repository.FindInviteByID(ctx, inviteID)
	if err != nil {
		return ErrInviteNotFound
	}

	if invite.InviteeID != userID {
		return ErrNotInvitee
	}

	if invite.Status != "pending" {
		return ErrInviteNotPending
	}

	return s.repository.UpdateInviteStatus(ctx, inviteID, "declined")
}
