package creditos

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"
)

// pendingTopUp cria uma recarga de 1000 no Stripe e devolve ela gravada.
func (e *env) pendingTopUp(t *testing.T, userID string) TopUp {
	t.Helper()
	tu, err := e.svc.CreateTopUp(ctx, userID, CreateInput{AmountCents: 1000})
	if err != nil {
		t.Fatal(err)
	}
	saved, _ := e.store.TopUp(ctx, tu.ID)
	return saved
}

func paidFor(tu TopUp) ChargeState {
	return ChargeState{Status: StatusPaid, TopUpID: tu.ID, AmountCents: tu.AmountCents, Currency: "brl", PaymentRef: "pi_" + tu.ID, Method: "card", PaidAt: &t0}
}

func TestSyncCreditaEAvisaUmaVez(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	tu := e.pendingTopUp(t, me)
	e.stripe.set(tu.ProviderRef, paidFor(tu))
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	sent := e.pub.sent()
	if len(sent) != 2 || sent[0].user != me || sent[0].typ != EventTopUp || sent[0].payload["id"] != tu.ID || sent[0].payload["status"] != "paid" ||
		sent[1].typ != EventBalance || sent[1].payload["balance_cents"] != float64(1000) {
		t.Fatalf("eventos = %+v", sent)
	}
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	if len(e.pub.sent()) != 2 || e.store.balances[me] != 1000 {
		t.Fatalf("segundo sync publicou ou creditou: %+v, saldo %d", e.pub.sent(), e.store.balances[me])
	}
	got, _ := e.store.TopUp(ctx, tu.ID)
	if got.Status != StatusPaid || got.CheckedAt == nil {
		t.Fatalf("recarga = %+v", got)
	}
}

func TestSyncQueNaoBateNaoCredita(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	tu := e.pendingTopUp(t, me)
	st := paidFor(tu)
	st.AmountCents = 100
	e.stripe.set(tu.ProviderRef, st)
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	if got, _ := e.store.TopUp(ctx, tu.ID); got.Status != StatusPending || e.store.balances[me] != 0 || len(e.pub.sent()) != 0 {
		t.Fatalf("recarga = %+v, saldo %d", got, e.store.balances[me])
	}
}

func TestSyncTentaDeNovoNoStale(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	tu := e.pendingTopUp(t, me)
	e.stripe.set(tu.ProviderRef, paidFor(tu))
	e.store.staleOnce[tu.ID] = true
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	if e.store.balances[me] != 1000 {
		t.Fatalf("saldo = %d", e.store.balances[me])
	}
}

func TestSyncSemDonoCreditaSemAvisar(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	tu := e.pendingTopUp(t, me)
	tu.UserID = ""
	e.store.topUps[tu.ID] = tu
	e.stripe.set(tu.ProviderRef, paidFor(tu))
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	if len(e.store.entries) != 1 || len(e.pub.sent()) != 0 {
		t.Fatalf("lançamentos %+v, eventos %+v", e.store.entries, e.pub.sent())
	}
}

func TestSyncReferenciaDesconhecidaEErroDoProvedor(t *testing.T) {
	e := newEnv(true, false)
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, "cs_nada"); err != nil {
		t.Fatalf("desconhecida: %v", err)
	}
	if err := e.svc.SyncByPaymentRef(ctx, "pi_nada"); err != nil {
		t.Fatalf("pagamento desconhecido: %v", err)
	}
	tu := e.pendingTopUp(t, e.verified("u1"))
	e.stripe.getErr = errors.New("fora do ar")
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, tu.ProviderRef); err == nil {
		t.Fatal("erro do provedor devia voltar")
	}
}

func TestSyncPorPagamentoAplicaOEstorno(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	tu := e.pendingTopUp(t, me)
	e.stripe.set(tu.ProviderRef, paidFor(tu))
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	st := paidFor(tu)
	st.Refunds = []Refund{{Ref: "re_1", Cents: 1000, State: RefundDone}}
	e.stripe.set(tu.ProviderRef, st)
	if err := e.svc.SyncByPaymentRef(ctx, "pi_"+tu.ID); err != nil {
		t.Fatal(err)
	}
	got, _ := e.store.TopUp(ctx, tu.ID)
	if got.Status != StatusRefunded || e.store.balances[me] != 0 {
		t.Fatalf("recarga = %+v, saldo %d", got, e.store.balances[me])
	}
	last := e.pub.sent()[len(e.pub.sent())-1]
	if last.typ != EventBalance || last.payload["balance_cents"] != float64(0) {
		t.Fatalf("último evento = %+v", last)
	}
}

func TestSyncComProvedorDesligado(t *testing.T) {
	e := newEnv(true, false)
	tu := e.pendingTopUp(t, e.verified("u1"))
	delete(e.svc.providers, ProviderStripe)
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, tu.ProviderRef); !errors.Is(err, ErrProviderOff) {
		t.Fatalf("erro = %v", err)
	}
}

func TestTopUpStatusConsultaNoMaximoACada10s(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	tu := e.pendingTopUp(t, me)
	if _, err := e.svc.TopUpStatus(ctx, me, tu.ID); err != nil {
		t.Fatal(err)
	}
	e.clock.advance(5 * time.Second)
	if _, err := e.svc.TopUpStatus(ctx, me, tu.ID); err != nil {
		t.Fatal(err)
	}
	if n := e.stripe.calls(tu.ProviderRef); n != 1 {
		t.Fatalf("provedor chamado %d vezes em 5 s", n)
	}
	e.clock.advance(5 * time.Second)
	e.stripe.set(tu.ProviderRef, paidFor(tu))
	got, err := e.svc.TopUpStatus(ctx, me, tu.ID)
	if err != nil || got.Status != StatusPaid || e.stripe.calls(tu.ProviderRef) != 2 {
		t.Fatalf("depois de 10 s = %+v, %v, %d chamadas", got, err, e.stripe.calls(tu.ProviderRef))
	}
	e.clock.advance(time.Minute)
	if _, err := e.svc.TopUpStatus(ctx, me, tu.ID); err != nil || e.stripe.calls(tu.ProviderRef) != 2 {
		t.Fatalf("paga não reconfere: %v, %d chamadas", err, e.stripe.calls(tu.ProviderRef))
	}
}

func TestTopUpStatusComProvedorForaDevolveOQueTem(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	tu := e.pendingTopUp(t, me)
	e.stripe.getErr = errors.New("fora do ar")
	got, err := e.svc.TopUpStatus(ctx, me, tu.ID)
	if err != nil || got.Status != StatusPending {
		t.Fatalf("recarga = %+v, %v", got, err)
	}
}

func TestFalhaPorPagamentoParcialLevaOMotivo(t *testing.T) {
	e := newEnv(false, true)
	me := e.verified("u1")
	partial := e.cryptoPending(me, "c1")
	plain := e.cryptoPending(me, "c2")
	e.crypto.set(partial.ProviderRef, ChargeState{Status: StatusFailed, Reason: ReasonPartial})
	e.crypto.set(plain.ProviderRef, ChargeState{Status: StatusFailed})
	for _, ref := range []string{partial.ProviderRef, plain.ProviderRef} {
		if err := e.svc.SyncByProviderRef(ctx, ProviderNowPayments, ref); err != nil {
			t.Fatal(err)
		}
	}
	sent := e.pub.sent()
	if len(sent) != 2 || sent[0].payload["reason"] != "partial" || sent[1].payload["reason"] != "" {
		t.Fatalf("eventos = %+v", sent)
	}
	got, err := e.svc.TopUpStatus(ctx, me, partial.ID)
	raw, _ := json.Marshal(got)
	if err != nil || got.Status != StatusFailed || !strings.Contains(string(raw), `"reason":"partial"`) {
		t.Fatalf("parcial = %s, %v", raw, err)
	}
	got, _ = e.svc.TopUpStatus(ctx, me, plain.ID)
	if raw, _ = json.Marshal(got); !strings.Contains(string(raw), `"reason":""`) {
		t.Fatalf("falha comum = %s", raw)
	}
}

func TestTopUpStatusDeOutraPessoa(t *testing.T) {
	e := newEnv(true, false)
	tu := e.pendingTopUp(t, e.verified("u1"))
	if _, err := e.svc.TopUpStatus(ctx, "u2", tu.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("erro = %v", err)
	}
	if _, err := e.svc.TopUpStatus(ctx, "u2", "nao-existe"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("erro = %v", err)
	}
}
