package creditos

import (
	"context"
	"errors"
	"log"
)

// adopt: aviso de uma cobrança que não é de nenhuma recarga. Na
// NOWPayments, quem troca de moeda na página da fatura gera um pagamento
// novo na mesma fatura e com o mesmo order_id (o id da recarga): ele vira a
// cobrança da recarga se a fatura bater com a gravada, e segue como
// qualquer conferência. O resto (Stripe incluído) só vai para o log.
func (s *Service) adopt(ctx context.Context, provider, ref string) error {
	p := s.providers[provider]
	if provider != ProviderNowPayments || p == nil {
		log.Printf("[creditos] cobrança %s/%s que não é de nenhuma recarga", provider, ref)
		return nil
	}
	st, err := p.GetCharge(ctx, ref)
	if err != nil {
		return err
	}
	t, err := s.store.TopUp(ctx, st.TopUpID)
	if err != nil && !errors.Is(err, ErrNotFound) {
		return err
	}
	if why := refuseAdopt(t, provider, st); why != "" {
		log.Printf("[creditos] pagamento %s da NOWPayments ignorado: %s", ref, why)
		return nil
	}
	unlock := s.locks.lock(t.ID)
	defer unlock()
	if err := s.store.SetProviderRef(ctx, t.ID, ref); err != nil {
		return err
	}
	log.Printf("[creditos] recarga %s passa a usar o pagamento %s (mesma fatura)", t.ID, ref)
	t.ProviderRef = ref
	return s.settle(ctx, t, st)
}

// refuseAdopt: por que o pagamento não vira a cobrança da recarga t ("" =
// vira). Recarga já paga não troca de cobrança (um segundo pagamento é
// acerto manual) e pagamento vencido não toma o lugar de outro (é o aviso
// do pagamento antigo, abandonado na troca de moeda).
func refuseAdopt(t TopUp, provider string, st ChargeState) string {
	switch {
	case t.ID == "" || t.Provider != provider:
		return "o order_id não é de nenhuma recarga em cripto"
	case t.InvoiceRef == "" || st.InvoiceRef != t.InvoiceRef:
		return "a fatura não bate com a da recarga " + t.ID
	case settled(t.Status):
		return "a recarga " + t.ID + " já foi paga (segundo pagamento: acerto manual)"
	case st.Status == StatusExpired:
		return "pagamento vencido"
	}
	return ""
}
