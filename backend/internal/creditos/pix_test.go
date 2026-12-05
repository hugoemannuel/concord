package creditos

import (
	"errors"
	"testing"
	"time"
)

var pixQR = &PixInfo{Code: "00020126br.gov.bcb.pix", QR: "data:image/png;base64,iVBORw0KGgo="}

func TestPixCriaPagamentoNoAppEGuardaOQR(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	e.pix.pix = pixQR
	e.pix.expiresAt = t0.Add(30 * time.Minute)
	tu, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000, Method: MethodPix})
	if err != nil {
		t.Fatal(err)
	}
	if len(e.pix.created) != 1 || len(e.stripe.created) != 0 {
		t.Fatalf("pix %d, página %d", len(e.pix.created), len(e.stripe.created))
	}
	if tu.Provider != ProviderStripePix || tu.Method != MethodPix || tu.ProviderRef != "ref_"+tu.ID || tu.Pix == nil || *tu.Pix != *pixQR ||
		tu.URL != "https://pagar/ref_"+tu.ID || !tu.ExpiresAt.Equal(t0.Add(30*time.Minute)) {
		t.Fatalf("recarga = %+v", tu)
	}
	// Reabrir depois (a consulta e a lista de pendentes) mostra o mesmo QR.
	e.clock.advance(20 * time.Second)
	again, err := e.svc.TopUpStatus(ctx, me, tu.ID)
	if err != nil || again.Pix == nil || *again.Pix != *pixQR || again.URL != tu.URL || !again.ExpiresAt.Equal(tu.ExpiresAt) {
		t.Fatalf("reaberta = %+v, %v", again, err)
	}
	v, err := e.svc.View(ctx, me)
	if err != nil || len(v.Pending) != 1 || v.Pending[0].Pix == nil || *v.Pending[0].Pix != *pixQR || v.Pending[0].Method != MethodPix {
		t.Fatalf("pendentes = %+v, %v", v.Pending, err)
	}
}

func TestCartaoUsaAPaginaSoComCartao(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	tu, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000, Method: MethodCard})
	if err != nil {
		t.Fatal(err)
	}
	if len(e.stripe.created) != 1 || e.stripe.created[0].Method != MethodCard || len(e.pix.created) != 0 {
		t.Fatalf("pedidos = %+v / %+v", e.stripe.created, e.pix.created)
	}
	if tu.Provider != ProviderStripe || tu.Method != MethodCard || tu.Pix != nil {
		t.Fatalf("recarga = %+v", tu)
	}
}

// Cliente antigo: provider sem method continua valendo (stripe = a página
// com Pix e cartão; nowpayments = cripto).
func TestPedidoAntigoSemMetodo(t *testing.T) {
	casos := []struct {
		in       CreateInput
		provider string
		method   string
	}{
		{CreateInput{AmountCents: 1000}, ProviderStripe, ""},
		{CreateInput{AmountCents: 1000, Provider: ProviderStripe}, ProviderStripe, ""},
		{CreateInput{AmountCents: 1000, Provider: ProviderNowPayments, Coin: "btc"}, ProviderNowPayments, MethodCrypto},
		{CreateInput{AmountCents: 1000, Method: MethodCrypto, Coin: "btc"}, ProviderNowPayments, MethodCrypto},
		// O método manda: provider junto é ignorado.
		{CreateInput{AmountCents: 1000, Provider: ProviderNowPayments, Method: MethodPix}, ProviderStripePix, MethodPix},
	}
	for _, c := range casos {
		e := newEnv(true, true)
		me := e.verified("u1")
		e.mins.mins["btc"] = 500
		tu, err := e.svc.CreateTopUp(ctx, me, c.in)
		if err != nil || tu.Provider != c.provider || tu.Method != c.method {
			t.Errorf("%+v: recarga = %s/%q, %v", c.in, tu.Provider, tu.Method, err)
		}
		if c.provider == ProviderStripe && (len(e.stripe.created) != 1 || e.stripe.created[0].Method != "") {
			t.Errorf("%+v: a página antiga não restringe o meio: %+v", c.in, e.stripe.created)
		}
	}
}

func TestMetodoDesconhecidoOuDesligado(t *testing.T) {
	e := newEnv(false, true)
	me := e.verified("u1")
	for _, m := range []string{"boleto", MethodPix, MethodCard} {
		if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000, Method: m}); !errors.Is(err, ErrProviderOff) {
			t.Errorf("%s: %v", m, err)
		}
	}
}

func TestPixPagoCreditaUmaVezMesmoComAvisoRepetido(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	e.pix.pix = pixQR
	tu, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000, Method: MethodPix})
	if err != nil {
		t.Fatal(err)
	}
	e.pix.set(tu.ProviderRef, ChargeState{Status: StatusPaid, TopUpID: tu.ID, AmountCents: 1000, Currency: "brl", PaymentRef: tu.ProviderRef, Method: MethodPix, PaidAt: &t0})
	for range 3 {
		if err := e.svc.SyncByPaymentIntent(ctx, tu.ProviderRef); err != nil {
			t.Fatal(err)
		}
	}
	got, _ := e.store.TopUp(ctx, tu.ID)
	if e.store.balances[me] != 1000 || got.Status != StatusPaid || got.PaymentRef != tu.ProviderRef {
		t.Fatalf("saldo %d, recarga %+v", e.store.balances[me], got)
	}
}

func TestPixComValorOuRecargaDiferenteNaoCredita(t *testing.T) {
	for _, st := range []ChargeState{
		{Status: StatusPaid, TopUpID: "outra", AmountCents: 1000, Currency: "brl"},
		{Status: StatusPaid, AmountCents: 999, Currency: "brl"},
		{Status: StatusPaid, AmountCents: 1000, Currency: "usd"},
	} {
		e := newEnv(true, false)
		me := e.verified("u1")
		tu, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000, Method: MethodPix})
		if err != nil {
			t.Fatal(err)
		}
		if st.TopUpID == "" {
			st.TopUpID = tu.ID
		}
		e.pix.set(tu.ProviderRef, st)
		if err := e.svc.SyncByPaymentIntent(ctx, tu.ProviderRef); err != nil {
			t.Fatal(err)
		}
		if got, _ := e.store.TopUp(ctx, tu.ID); e.store.balances[me] != 0 || got.Status != StatusPending {
			t.Errorf("%+v: saldo %d, status %s", st, e.store.balances[me], got.Status)
		}
	}
}

// O aviso payment_intent.* de um pagamento da página hospedada (já pago)
// acha a recarga pelo pagamento; o de um pagamento desconhecido não
// consulta nada.
func TestAvisoDePagamentoDaPaginaEDesconhecido(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	tu := e.pendingTopUp(t, me)
	e.stripe.set(tu.ProviderRef, paidFor(tu))
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	paid, _ := e.store.TopUp(ctx, tu.ID)
	before := e.stripe.calls(tu.ProviderRef)
	if err := e.svc.SyncByPaymentIntent(ctx, paid.PaymentRef); err != nil || e.stripe.calls(tu.ProviderRef) != before+1 {
		t.Fatalf("pelo pagamento: %v, consultas %d", err, e.stripe.calls(tu.ProviderRef))
	}
	if err := e.svc.SyncByPaymentIntent(ctx, "pi_desconhecido"); err != nil || e.pix.calls("pi_desconhecido") != 0 {
		t.Fatalf("desconhecido: %v", err)
	}
	if e.store.balances[me] != 1000 {
		t.Fatalf("saldo %d", e.store.balances[me])
	}
}
