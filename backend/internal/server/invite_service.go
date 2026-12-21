package server

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/audit"

	"github.com/google/uuid"
)

// Convites do Service: o direto a um amigo e o do código do link.

func (s *Service) InviteUser(ctx context.Context, serverID string, inviterID string, inviteeID string) error {
	if banned, err := s.repository.IsBanned(ctx, serverID, inviteeID); err != nil {
		return err
	} else if banned {
		return ErrBanned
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
	if err := s.repository.SetInviteCodeIfMissing(ctx, serverID, newInviteCode()); err != nil {
		return "", err
	}
	return s.repository.InviteCode(ctx, serverID)
}

// JoinByCode coloca o usuário no servidor do código. Já sendo membro, só
// devolve o servidor (entrar de novo não é erro).
func (s *Service) JoinByCode(ctx context.Context, rawCode string, userID string) (*Server, error) {
	code := normalizeInviteCode(rawCode)
	if code == "" {
		return nil, ErrInvalidCode
	}
	serverID, err := s.repository.FindIDByInviteCode(ctx, code)
	if err != nil {
		return nil, ErrInvalidCode
	}

	// Já sendo membro, entrar de novo não é erro.
	if err := s.Admit(ctx, serverID, userID); err != nil && !errors.Is(err, ErrAlreadyMember) {
		return nil, err
	}
	return s.repository.FindByID(ctx, serverID)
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
