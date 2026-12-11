package creditos

import (
	"context"
	"errors"
	"log"
	"time"
)

// checkEvery: a consulta do dono reconfere no provedor no máximo uma vez
// nesse intervalo.
const checkEvery = 10 * time.Second

// SyncByProviderRef: o aviso de um provedor sobre uma cobrança. Referência
// que não é de nenhuma recarga pode ser um pagamento novo na mesma fatura
// (adopt); senão, só vai para o log.
func (s *Service) SyncByProviderRef(ctx context.Context, provider, ref string) error {
	t, err := s.store.TopUpByProviderRef(ctx, provider, ref)
	if errors.Is(err, ErrNotFound) {
		return s.adopt(ctx, provider, ref)
	}
	if err != nil {
		return err
	}
	return s.sync(ctx, t)
}

// SyncByPaymentRef: aviso de estorno ou disputa, que cita o pagamento.
func (s *Service) SyncByPaymentRef(ctx context.Context, ref string) error {
	t, err := s.store.TopUpByPaymentRef(ctx, ref)
	if errors.Is(err, ErrNotFound) {
		log.Printf("[creditos] pagamento %s que não é de nenhuma recarga", ref)
		return nil
	}
	if err != nil {
		return err
	}
	return s.sync(ctx, t)
}

// SyncByPaymentIntent: aviso payment_intent.* do Stripe. O PaymentIntent é
// a cobrança do Pix no app (provedor_ref); se não for, pode ser o pagamento
// de uma página hospedada já paga (pagamento_ref). Os da página ainda não
// pagos chegam também pelo checkout.session.*: sem recarga, nada a fazer
// (e nada no log, para não encher a cada pagamento por cartão).
func (s *Service) SyncByPaymentIntent(ctx context.Context, id string) error {
	t, err := s.store.TopUpByProviderRef(ctx, ProviderStripePix, id)
	if errors.Is(err, ErrNotFound) {
		t, err = s.store.TopUpByPaymentRef(ctx, id)
	}
	if errors.Is(err, ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	return s.sync(ctx, t)
}

// TopUpStatus: a recarga para o dono. Pendente e sem conferência nos
// últimos 10 s, reconfere no provedor antes (rede de segurança se o aviso
// se perder); provedor fora do ar só vai para o log.
func (s *Service) TopUpStatus(ctx context.Context, userID, id string) (TopUp, error) {
	t, err := s.ownTopUp(ctx, userID, id)
	if err != nil {
		return TopUp{}, err
	}
	if t.Status != StatusPending || (t.CheckedAt != nil && s.now().Sub(*t.CheckedAt) < checkEvery) {
		return t, nil
	}
	if err := s.sync(ctx, t); err != nil {
		log.Printf("[creditos] conferir recarga %s: %v", t.ID, err)
		return t, nil
	}
	return s.store.TopUp(ctx, id)
}

// sync consulta a cobrança no provedor e aplica o que mudou (Plan +
// Commit), uma recarga por vez. Se outra confirmação aplicou antes
// (ErrStale), relê a recarga e tenta mais uma vez. Erro do provedor ou do
// banco volta (o webhook responde 500 para o provedor tentar de novo).
func (s *Service) sync(ctx context.Context, t TopUp) error {
	unlock := s.locks.lock(t.ID)
	defer unlock()
	p := s.providers[t.Provider]
	if p == nil {
		return ErrProviderOff
	}
	if t.ProviderRef == "" {
		return s.failOrphan(ctx, t)
	}
	st, err := p.GetCharge(ctx, t.ProviderRef)
	if err != nil {
		return err
	}
	return s.settle(ctx, t, st)
}

// settle aplica o estado da cobrança na recarga (com a trava dela já
// tomada), avisa o dono e marca a conferência.
func (s *Service) settle(ctx context.Context, t TopUp, st ChargeState) error {
	res, err := s.apply(ctx, t, st)
	if errors.Is(err, ErrStale) {
		if t, err = s.store.TopUp(ctx, t.ID); err != nil {
			return err
		}
		res, err = s.apply(ctx, t, st)
	}
	if err != nil {
		return err
	}
	s.publish(t.ID, res)
	s.announceGifts(ctx, res)
	return s.store.Touch(ctx, t.ID, s.now())
}

// failOrphan: recarga pendente sem cobrança no provedor (a gravação se
// perdeu no meio da criação). Passado o prazo, ela vira failed; antes,
// segue esperando (a criação pode estar em andamento).
func (s *Service) failOrphan(ctx context.Context, t TopUp) error {
	if t.Status != StatusPending || s.now().Before(t.ExpiresAt) {
		return nil
	}
	res, err := s.store.Commit(ctx, t.ID, StatusPending, Change{Status: StatusFailed})
	if errors.Is(err, ErrStale) {
		return nil
	}
	if err != nil {
		return err
	}
	s.publish(t.ID, res)
	return s.store.Touch(ctx, t.ID, s.now())
}

// apply: o plano da mudança e o Commit. Cobrança que não bate com a
// recarga só vai para o log.
func (s *Service) apply(ctx context.Context, t TopUp, st ChargeState) (Committed, error) {
	have, err := s.store.EntryKeys(ctx, t.ID)
	if err != nil {
		return Committed{}, err
	}
	c, ok := Plan(t, st, have)
	if !ok {
		log.Printf("[creditos] cobrança %s não bate com a recarga %s", t.ProviderRef, t.ID)
		return Committed{}, nil
	}
	return s.store.Commit(ctx, t.ID, t.Status, c)
}
