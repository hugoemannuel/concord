package creditos

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/platform/wsevent"
)

// Friends: a consulta de amizade aceita (friendship.Service.AreFriends).
type Friends interface {
	AreFriends(ctx context.Context, a, b string) (bool, error)
}

// checkRecipient: quem ganha um presente (comprado ou enviado do saldo). Amizade aceita primeiro
// (não conta nada da conta de quem não é amigo); depois, quem vê os
// créditos (prévia) e conta real e existente.
func (s *Service) checkRecipient(ctx context.Context, fromID, toID string) error {
	if s.friends == nil {
		return ErrNotFriend
	}
	ok, err := s.friends.AreFriends(ctx, fromID, toID)
	if err != nil {
		return err
	}
	if !ok {
		return ErrNotFriend
	}
	if !s.Visible(toID) {
		return ErrRecipientNotEligible
	}
	acc, err := s.store.Account(ctx, toID)
	if errors.Is(err, ErrNotFound) {
		return ErrRecipientNotEligible
	}
	if err != nil {
		return err
	}
	if blockedReason(acc) != "" {
		return ErrRecipientNotEligible
	}
	return nil
}

// sendBalance: o saldo novo para todos os aparelhos da pessoa.
func (s *Service) sendBalance(userID string, balance int64) {
	s.pub.SendToUser(userID, wsevent.Marshal(EventBalance, map[string]any{"balance_cents": balance}))
}
