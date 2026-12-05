package creditos

import (
	"context"
	"errors"
)

// CancelTopUp: a pessoa cancela a própria recarga pendente (a lista de
// pagamentos pendentes). No Stripe a cobrança é encerrada na API (sessão
// expirada, PaymentIntent cancelado); a NOWPayments não cancela, então a
// recarga só fecha do nosso lado. Fechada, ela vira expired com o motivo
// canceled: sai da lista e não conta mais para o limite de pendentes. Se o
// dinheiro chegar depois, entra pela regra do pagamento atrasado (expired →
// paid).
//
// Nunca cancela o que já foi pago: a recarga é relida na trava dela (a
// mesma da conferência) e o estado vem do provedor depois do pedido de
// cancelamento; pago, o saldo entra (uma vez, pela chave do lançamento) e a
// recarga volta paga. Repetir é seguro: o que não está pendente volta como
// está. De outra pessoa, ErrNotFound.
func (s *Service) CancelTopUp(ctx context.Context, userID, id string) (TopUp, error) {
	t, err := s.ownTopUp(ctx, userID, id)
	if err != nil {
		return TopUp{}, err
	}
	if t.Status != StatusPending {
		return t, nil
	}
	if err := s.cancel(ctx, t.ID); err != nil {
		return TopUp{}, err
	}
	return s.store.TopUp(ctx, id)
}

// ownTopUp: a recarga, só se for de userID (senão ErrNotFound).
func (s *Service) ownTopUp(ctx context.Context, userID, id string) (TopUp, error) {
	t, err := s.store.TopUp(ctx, id)
	if err != nil {
		return TopUp{}, err
	}
	if t.UserID == "" || t.UserID != userID {
		return TopUp{}, ErrNotFound
	}
	return t, nil
}

// cancel encerra a cobrança e aplica o estado, com a trava da recarga.
// Stripe que recusou o cancelamento com a cobrança ainda aberta (fora do
// ar, por exemplo) devolve o erro e nada muda: não fechamos do nosso lado
// o que ainda dá para pagar lá.
func (s *Service) cancel(ctx context.Context, id string) error {
	unlock := s.locks.lock(id)
	defer unlock()
	t, err := s.store.TopUp(ctx, id)
	if err != nil || t.Status != StatusPending {
		return err
	}
	if t.ProviderRef == "" {
		return s.closeOrphan(ctx, t)
	}
	p := s.providers[t.Provider]
	if p == nil {
		return ErrProviderOff
	}
	cancelErr := cancelAt(ctx, p, t.ProviderRef)
	st, err := p.GetCharge(ctx, t.ProviderRef)
	if err != nil {
		return err
	}
	st, ok := canceledState(st, cancelErr == nil)
	if !ok {
		return cancelErr
	}
	return s.settle(ctx, t, st)
}

// cancelAt pede o cancelamento a quem cancela na API; os outros (a
// NOWPayments) não têm o que pedir.
func cancelAt(ctx context.Context, p Provider, ref string) error {
	c, ok := p.(Canceler)
	if !ok {
		return nil
	}
	return c.CancelCharge(ctx, ref)
}

// canceledState: o estado a aplicar na recarga cancelada. Pago ou falho
// (o parcial guarda o motivo) fica como o provedor diz; vencido ou
// cancelado no provedor, e o pendente que dá para fechar (closable), viram
// expired com o motivo canceled. ok=false: ainda pendente e não dá para
// fechar.
func canceledState(st ChargeState, closable bool) (ChargeState, bool) {
	switch {
	case st.Status == StatusPaid || st.Status == StatusFailed:
		return st, true
	case st.Status == StatusPending && !closable:
		return st, false
	}
	st.Status, st.Reason = StatusExpired, ReasonCanceled
	return st, true
}

// closeOrphan: recarga sem cobrança no provedor (a gravação se perdeu na
// criação): fecha do nosso lado.
func (s *Service) closeOrphan(ctx context.Context, t TopUp) error {
	res, err := s.store.Commit(ctx, t.ID, StatusPending, Change{Status: StatusExpired, Reason: ReasonCanceled})
	if errors.Is(err, ErrStale) {
		return nil
	}
	if err != nil {
		return err
	}
	s.publish(t.ID, res)
	return nil
}
