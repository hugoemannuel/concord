package creditos

import (
	"encoding/json"
	"errors"
	"sync"
	"testing"
	"time"
)

// newTopUp cria uma recarga de 1000 pelo meio dado e devolve ela gravada.
func (e *env) newTopUp(t *testing.T, userID string, in CreateInput) TopUp {
	t.Helper()
	in.AmountCents = 1000
	tu, err := e.svc.CreateTopUp(ctx, userID, in)
	if err != nil {
		t.Fatal(err)
	}
	saved, _ := e.store.TopUp(ctx, tu.ID)
	return saved
}

func TestCancelarCadaTipoDePagamento(t *testing.T) {
	casos := []struct {
		name   string
		in     CreateInput
		prov   func(e *env) *fakeProvider
		inAPI  bool
		reason string
	}{
		{"Pix no app: cancela o PaymentIntent", CreateInput{Method: MethodPix}, func(e *env) *fakeProvider { return e.pix }, true, ReasonCanceled},
		{"cartão: expira a sessão", CreateInput{Method: MethodCard}, func(e *env) *fakeProvider { return e.stripe }, true, ReasonCanceled},
		{"página antiga: expira a sessão", CreateInput{}, func(e *env) *fakeProvider { return e.stripe }, true, ReasonCanceled},
		{"cripto: só do nosso lado", CreateInput{Method: MethodCrypto, Coin: "btc"}, func(e *env) *fakeProvider { return e.crypto }, false, ReasonCanceled},
	}
	for _, c := range casos {
		t.Run(c.name, func(t *testing.T) {
			e := newEnv(true, true)
			me := e.verified("u1")
			e.mins.mins["btc"] = 500
			tu := e.newTopUp(t, me, c.in)
			got, err := e.svc.CancelTopUp(ctx, me, tu.ID)
			if err != nil {
				t.Fatal(err)
			}
			if got.Status != StatusExpired || got.Reason != c.reason {
				t.Fatalf("recarga = %s/%q", got.Status, got.Reason)
			}
			if p := c.prov(e); (p.cancels() == 1) != c.inAPI {
				t.Fatalf("cancelamentos na API = %d", p.cancels())
			}
			if n, _ := e.store.CountPending(ctx, me, e.clock.now()); n != 0 {
				t.Fatalf("ainda conta para o limite: %d", n)
			}
			if v, _ := e.svc.View(ctx, me); len(v.Pending) != 0 {
				t.Fatalf("ainda na lista: %+v", v.Pending)
			}
			ev := e.pub.sent()
			if len(ev) != 1 || ev[0].typ != EventTopUp || ev[0].payload["status"] != "expired" || ev[0].payload["reason"] != ReasonCanceled {
				t.Fatalf("eventos = %+v", ev)
			}
		})
	}
}

func TestCancelarEIdempotenteESoDoDono(t *testing.T) {
	e := newEnv(true, false)
	me, other := e.verified("u1"), e.verified("u2")
	tu := e.newTopUp(t, me, CreateInput{Method: MethodPix})
	if _, err := e.svc.CancelTopUp(ctx, other, tu.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("de outra pessoa: %v", err)
	}
	if _, err := e.svc.CancelTopUp(ctx, me, "nao-existe"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("inexistente: %v", err)
	}
	for range 2 {
		got, err := e.svc.CancelTopUp(ctx, me, tu.ID)
		if err != nil || got.Status != StatusExpired {
			t.Fatalf("cancelar = %+v, %v", got, err)
		}
	}
	if e.pix.cancels() != 1 || len(e.pub.sent()) != 1 {
		t.Fatalf("cancelou %d vezes na API, %d eventos", e.pix.cancels(), len(e.pub.sent()))
	}
}

func TestCancelarNuncaCancelaOQueJaFoiPago(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	tu := e.newTopUp(t, me, CreateInput{Method: MethodPix})
	e.pix.set(tu.ProviderRef, paidFor(tu))
	if err := e.svc.SyncByPaymentIntent(ctx, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	got, err := e.svc.CancelTopUp(ctx, me, tu.ID)
	if err != nil || got.Status != StatusPaid || e.pix.cancels() != 0 || e.store.balances[me] != 1000 {
		t.Fatalf("recarga %+v, %v, cancelamentos %d, saldo %d", got, err, e.pix.cancels(), e.store.balances[me])
	}
}

// A pessoa pagou e clicou em cancelar antes do aviso chegar: o Stripe
// recusa o cancelamento, a consulta mostra pago e o saldo entra uma vez.
func TestCancelarDepoisDePagarCreditaUmaVez(t *testing.T) {
	for _, in := range []CreateInput{{Method: MethodPix}, {Method: MethodCard}} {
		e := newEnv(true, false)
		me := e.verified("u1")
		tu := e.newTopUp(t, me, in)
		p := e.pix
		if in.Method == MethodCard {
			p = e.stripe
		}
		p.set(tu.ProviderRef, paidFor(tu))
		got, err := e.svc.CancelTopUp(ctx, me, tu.ID)
		if err != nil || got.Status != StatusPaid || e.store.balances[me] != 1000 {
			t.Fatalf("%s: recarga %+v, %v, saldo %d", in.Method, got, err, e.store.balances[me])
		}
		if err := e.svc.SyncByProviderRef(ctx, tu.Provider, tu.ProviderRef); err != nil || e.store.balances[me] != 1000 {
			t.Fatalf("%s: aviso depois: %v, saldo %d", in.Method, err, e.store.balances[me])
		}
	}
}

// Cancelar e o aviso de pagamento ao mesmo tempo, muitas vezes: o saldo
// entra exatamente uma vez.
func TestCancelarCorrendoComOPagamento(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	tu := e.newTopUp(t, me, CreateInput{Method: MethodPix})
	e.pix.set(tu.ProviderRef, paidFor(tu))
	var wg sync.WaitGroup
	for range 10 {
		wg.Go(func() { _, _ = e.svc.CancelTopUp(ctx, me, tu.ID) })
		wg.Go(func() { _ = e.svc.SyncByPaymentIntent(ctx, tu.ProviderRef) })
	}
	wg.Wait()
	got, _ := e.store.TopUp(ctx, tu.ID)
	if e.store.balances[me] != 1000 || got.Status != StatusPaid || len(e.store.entries) != 1 {
		t.Fatalf("saldo %d, status %s, lançamentos %d", e.store.balances[me], got.Status, len(e.store.entries))
	}
}

// Cripto fechada do nosso lado: se o dinheiro chegar depois, entra (regra
// do pagamento atrasado), uma vez só.
func TestCriptoCanceladaQueChegaDepoisCredita(t *testing.T) {
	e := newEnv(false, true)
	me := e.verified("u1")
	e.mins.mins["btc"] = 500
	tu := e.newTopUp(t, me, CreateInput{Method: MethodCrypto, Coin: "btc"})
	if _, err := e.svc.CancelTopUp(ctx, me, tu.ID); err != nil {
		t.Fatal(err)
	}
	e.crypto.set(tu.ProviderRef, paidFor(tu))
	for range 2 {
		if err := e.svc.SyncByProviderRef(ctx, ProviderNowPayments, tu.ProviderRef); err != nil {
			t.Fatal(err)
		}
	}
	got, _ := e.store.TopUp(ctx, tu.ID)
	if e.store.balances[me] != 1000 || got.Status != StatusPaid {
		t.Fatalf("saldo %d, status %s", e.store.balances[me], got.Status)
	}
}

// Stripe fora do ar ao cancelar e a cobrança ainda aberta: nada muda (não
// fechamos do nosso lado o que ainda dá para pagar no Stripe).
func TestCancelarComStripeForaMantemPendente(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	tu := e.newTopUp(t, me, CreateInput{Method: MethodPix})
	e.pix.cancelErr = errors.New("stripe fora do ar")
	if _, err := e.svc.CancelTopUp(ctx, me, tu.ID); err == nil {
		t.Fatal("deveria falhar")
	}
	if got, _ := e.store.TopUp(ctx, tu.ID); got.Status != StatusPending {
		t.Fatalf("status %s", got.Status)
	}
	e.pix.getErr = errors.New("consulta fora")
	e.pix.cancelErr = nil
	e.pix.set(tu.ProviderRef, ChargeState{Status: StatusPending})
	if _, err := e.svc.CancelTopUp(ctx, me, tu.ID); err == nil {
		t.Fatal("sem a consulta, não fecha")
	}
	if got, _ := e.store.TopUp(ctx, tu.ID); got.Status != StatusPending {
		t.Fatalf("status %s", got.Status)
	}
}

func TestCancelarParcialMantemOMotivo(t *testing.T) {
	e := newEnv(false, true)
	me := e.verified("u1")
	e.mins.mins["btc"] = 500
	tu := e.newTopUp(t, me, CreateInput{Method: MethodCrypto, Coin: "btc"})
	e.crypto.set(tu.ProviderRef, ChargeState{Status: StatusFailed, Reason: ReasonPartial, TopUpID: tu.ID})
	got, err := e.svc.CancelTopUp(ctx, me, tu.ID)
	if err != nil || got.Status != StatusFailed || got.Reason != ReasonPartial {
		t.Fatalf("recarga = %+v, %v", got, err)
	}
}

func TestCancelarOrfaFechaDoNossoLado(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	e.orphan(me, "11111111-1111-1111-1111-111111111111")
	got, err := e.svc.CancelTopUp(ctx, me, "11111111-1111-1111-1111-111111111111")
	if err != nil || got.Status != StatusExpired || got.Reason != ReasonCanceled || e.stripe.cancels() != 0 {
		t.Fatalf("recarga = %+v, %v", got, err)
	}
}

// Três pendentes travam a quarta; cancelar uma libera.
func TestCancelarLiberaOLimite(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	var first TopUp
	for i := range MaxPending {
		tu := e.newTopUp(t, me, CreateInput{Method: MethodPix})
		if i == 0 {
			first = tu
		}
	}
	if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000, Method: MethodPix}); !errors.Is(err, ErrTooManyPending) {
		t.Fatalf("quarta: %v", err)
	}
	if _, err := e.svc.CancelTopUp(ctx, me, first.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000, Method: MethodPix}); err != nil {
		t.Fatalf("depois de cancelar: %v", err)
	}
}

func TestViewMostraAsParciaisRecentes(t *testing.T) {
	e := newEnv(false, true)
	me := e.verified("u1")
	e.mins.mins["btc"] = 500
	tu := e.newTopUp(t, me, CreateInput{Method: MethodCrypto, Coin: "btc"})
	e.crypto.set(tu.ProviderRef, ChargeState{Status: StatusFailed, Reason: ReasonPartial, TopUpID: tu.ID})
	if err := e.svc.SyncByProviderRef(ctx, ProviderNowPayments, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	v, err := e.svc.View(ctx, me)
	if err != nil || len(v.Partial) != 1 || v.Partial[0].ID != tu.ID || len(v.Pending) != 0 {
		t.Fatalf("view = %+v, %v", v, err)
	}
	e.clock.advance(partialWindow + time.Minute)
	if v, _ := e.svc.View(ctx, me); len(v.Partial) != 0 {
		t.Fatalf("parcial antiga ainda aparece: %+v", v.Partial)
	}
	raw, _ := json.Marshal(hiddenView())
	var m map[string]any
	_ = json.Unmarshal(raw, &m)
	if m["partial"] == nil {
		t.Fatalf("fora da prévia, partial sai como []: %s", raw)
	}
}
