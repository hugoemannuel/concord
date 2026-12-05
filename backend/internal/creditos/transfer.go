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

// TransferInput: o pedido de POST /creditos/transferencias. Key é gerada
// pelo app e torna o envio repetível sem mover duas vezes.
type TransferInput struct {
	ToUserID    string `json:"to_user_id"`
	AmountCents int    `json:"amount_cents"`
	Message     string `json:"message"`
	Key         string `json:"key"`
}

// TransferResult: o lançamento de quem enviou e o saldo dele depois.
type TransferResult struct {
	Entry        Entry `json:"entry"`
	BalanceCents int64 `json:"balance_cents"`
}

// Transfer manda parte do saldo para um amigo: valor de R$ 1 até o saldo,
// mensagem opcional de até 80 caracteres, as duas contas reais. Sem
// desfazer. Os dois lados recebem creditos:saldo (a repetição da mesma
// chave não move nem avisa de novo).
func (s *Service) Transfer(ctx context.Context, fromID string, in TransferInput) (TransferResult, error) {
	msg, err := checkTransferInput(fromID, in)
	if err != nil {
		return TransferResult{}, err
	}
	if err := s.checkSender(ctx, fromID); err != nil {
		return TransferResult{}, err
	}
	if err := s.checkRecipient(ctx, fromID, in.ToUserID); err != nil {
		return TransferResult{}, err
	}
	res, err := s.store.Transfer(ctx, TransferRequest{From: fromID, To: in.ToUserID, Cents: in.AmountCents, Message: msg, Key: in.Key})
	if err != nil {
		return TransferResult{}, err
	}
	if !res.Replayed {
		s.sendBalance(fromID, res.FromBalance)
		s.sendBalance(in.ToUserID, res.ToBalance)
		s.sendGift(in.ToUserID, res.Received)
	}
	return TransferResult{Entry: res.Entry, BalanceCents: res.FromBalance}, nil
}

// checkTransferInput: as regras que não precisam do banco (valor,
// mensagem, chave, para si mesmo). Devolve a mensagem limpa.
func checkTransferInput(fromID string, in TransferInput) (string, error) {
	if !ValidTransferAmount(in.AmountCents) {
		return "", ErrInvalidAmount
	}
	msg, ok := CleanMessage(in.Message)
	if !ok {
		return "", ErrInvalidMessage
	}
	if !ValidTransferKey(in.Key) {
		return "", ErrInvalidKey
	}
	if in.ToUserID == fromID {
		return "", ErrSameUser
	}
	return msg, nil
}

// checkSender: quem envia precisa ser conta real (o mesmo bloqueio da
// recarga, com o motivo).
func (s *Service) checkSender(ctx context.Context, userID string) error {
	acc, err := s.store.Account(ctx, userID)
	if err != nil {
		return err
	}
	if reason := blockedReason(acc); reason != "" {
		return &NotEligibleError{Reason: reason}
	}
	return nil
}

// checkRecipient: amizade aceita primeiro (não conta nada da conta de
// quem não é amigo); depois, quem vê os créditos (prévia) e conta real e
// existente.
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
