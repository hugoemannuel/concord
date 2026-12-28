package friendship

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/bot"
)

// Quem pode mandar DM para quem.

// IsBlockedEither: algum dos dois bloqueou o outro.
func (s *Service) IsBlockedEither(ctx context.Context, a string, b string) (bool, error) {
	aBlocksB, bBlocksA, err := s.repository.Blocks(ctx, a, b)
	if err != nil {
		return false, err
	}
	return aBlocksB || bBlocksA, nil
}

// CanDirectMessage é a regra da DM 1:1: a de CanInviteToCall e, além dela, a conversa
// com o admin, que é aberta a todos (admin_contact.go).
func (s *Service) CanDirectMessage(ctx context.Context, fromID string, toID string) error {
	err := s.CanInviteToCall(ctx, fromID, toID)
	if errors.Is(err, ErrCannotMessage) && s.withAdmin(ctx, fromID, toID) {
		return nil
	}
	return err
}

// CanInviteToCall: ninguém bloqueado; amigos sempre; sem amizade, só quem divide um
// servidor e se o destinatário permite DM de membros de servidores.
func (s *Service) CanInviteToCall(ctx context.Context, fromID string, toID string) error {
	if bot.IsBot(toID) || bot.IsBot(fromID) {
		return ErrBotUser
	}
	blocked, err := s.IsBlockedEither(ctx, fromID, toID)
	if err != nil {
		return err
	}
	if blocked {
		return ErrBlocked
	}

	if friends, _ := s.AreFriends(ctx, fromID, toID); friends {
		return nil
	}

	if s.servers == nil {
		return ErrCannotMessage
	}
	to, err := s.userService.FindByID(ctx, toID)
	if err != nil {
		return ErrUserNotFound
	}
	if !to.AllowServerDMs {
		return ErrCannotMessage
	}
	shares, err := s.servers.SharesServer(ctx, fromID, toID)
	if err != nil || !shares {
		return ErrCannotMessage
	}
	return nil
}
