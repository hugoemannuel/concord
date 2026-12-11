package creditos

import (
	"testing"
)

// invoiced: recarga em cripto pendente com o pagamento np_<id> na fatura inv.
func (e *env) invoiced(userID, id, inv string) TopUp {
	tu := e.cryptoPending(userID, id)
	_ = e.store.SetCharge(ctx, id, Charge{Ref: tu.ProviderRef, InvoiceRef: inv, ExpiresAt: tu.ExpiresAt})
	saved, _ := e.store.TopUp(ctx, id)
	return saved
}

// otherCoin: o pagamento que a página da fatura cria quando a pessoa troca
// de moeda (mesma fatura, mesmo order_id).
func otherCoin(tu TopUp, inv string, status Status) ChargeState {
	return ChargeState{Status: status, TopUpID: tu.ID, InvoiceRef: inv, AmountCents: tu.AmountCents, Currency: "brl",
		PaymentRef: "np:novo", Method: "crypto", PaidAt: &t0}
}

func TestPagamentoNovoNaMesmaFaturaViraACobranca(t *testing.T) {
	e := newEnv(false, true)
	me := e.verified("u1")
	tu := e.invoiced(me, "c1", "inv1")
	e.crypto.set("novo", otherCoin(tu, "inv1", StatusPaid))
	if err := e.svc.SyncByProviderRef(ctx, ProviderNowPayments, "novo"); err != nil {
		t.Fatal(err)
	}
	got, _ := e.store.TopUp(ctx, tu.ID)
	if got.ProviderRef != "novo" || got.Status != StatusPaid || e.store.balances[me] != 1000 {
		t.Fatalf("recarga = %+v, saldo %d", got, e.store.balances[me])
	}
	// O aviso do pagamento antigo, que venceu, não toma a cobrança de volta.
	e.crypto.set(tu.ProviderRef, otherCoin(tu, "inv1", StatusExpired))
	if err := e.svc.SyncByProviderRef(ctx, ProviderNowPayments, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	if got, _ := e.store.TopUp(ctx, tu.ID); got.ProviderRef != "novo" || got.Status != StatusPaid {
		t.Fatalf("depois do aviso antigo = %+v", got)
	}
	// Recarga já paga não troca de cobrança (um segundo pagamento é acerto manual).
	e.crypto.set("terceiro", otherCoin(tu, "inv1", StatusPaid))
	if err := e.svc.SyncByProviderRef(ctx, ProviderNowPayments, "terceiro"); err != nil {
		t.Fatal(err)
	}
	if got, _ := e.store.TopUp(ctx, tu.ID); got.ProviderRef != "novo" || e.store.balances[me] != 1000 {
		t.Fatalf("depois do terceiro = %+v, saldo %d", got, e.store.balances[me])
	}
}

func TestPagamentoNovoQueNaoBateEIgnorado(t *testing.T) {
	e := newEnv(false, true)
	me := e.verified("u1")
	tu := e.invoiced(me, "c1", "inv1")
	stranger := otherCoin(tu, "inv1", StatusPaid)
	stranger.TopUpID = "outra"
	casos := map[string]ChargeState{
		"outra fatura":   otherCoin(tu, "inv2", StatusPaid),
		"sem fatura":     otherCoin(tu, "", StatusPaid),
		"outro order_id": stranger,
	}
	for nome, st := range casos {
		e.crypto.set("novo", st)
		if err := e.svc.SyncByProviderRef(ctx, ProviderNowPayments, "novo"); err != nil {
			t.Fatalf("%s: %v", nome, err)
		}
		if got, _ := e.store.TopUp(ctx, tu.ID); got.ProviderRef != tu.ProviderRef || got.Status != StatusPending || e.store.balances[me] != 0 {
			t.Fatalf("%s: recarga = %+v", nome, got)
		}
	}
}

func TestSessaoDesconhecidaDoStripeNaoConsulta(t *testing.T) {
	e := newEnv(true, false)
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, "cs_estranha"); err != nil {
		t.Fatal(err)
	}
	if e.stripe.calls("cs_estranha") != 0 {
		t.Fatal("sessão que não é nossa não é consultada")
	}
}
