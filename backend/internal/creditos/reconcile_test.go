package creditos

import (
	"context"
	"errors"
	"testing"
	"testing/synctest"
	"time"
)

func TestReconcileSoConfereAsVencidas(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	old := e.pendingTopUp(t, me)
	e.clock.advance(20 * time.Minute)
	fresh := e.pendingTopUp(t, me)
	e.clock.advance(15 * time.Minute) // a velha venceu (35 min), a nova não (15)
	e.stripe.set(old.ProviderRef, ChargeState{Status: StatusExpired})
	e.svc.reconcile(ctx)
	if e.stripe.calls(old.ProviderRef) != 1 || e.stripe.calls(fresh.ProviderRef) != 0 {
		t.Fatalf("chamadas: velha %d, nova %d", e.stripe.calls(old.ProviderRef), e.stripe.calls(fresh.ProviderRef))
	}
	if got, _ := e.store.TopUp(ctx, old.ID); got.Status != StatusExpired {
		t.Fatalf("velha = %+v", got)
	}
	e.clock.advance(3 * time.Hour) // fora da janela de 2 h
	e.svc.reconcile(ctx)
	if e.stripe.calls(fresh.ProviderRef) != 0 {
		t.Fatal("recarga fora da janela não é reconferida")
	}
}

// cryptoPending grava uma recarga pendente em cripto, já com o pagamento.
func (e *env) cryptoPending(userID, id string) TopUp {
	now := e.clock.now()
	tu := TopUp{ID: id, UserID: userID, Provider: ProviderNowPayments, AmountCents: 1000, ExpiresAt: now.Add(cryptoTTL), CreatedAt: now}
	_ = e.store.CreateTopUp(ctx, tu)
	_ = e.store.SetCharge(ctx, id, Charge{Ref: "np_" + id, ExpiresAt: tu.ExpiresAt})
	saved, _ := e.store.TopUp(ctx, id)
	return saved
}

func TestReconcileCriptoSegue7DiasACada30Min(t *testing.T) {
	e := newEnv(false, true)
	tu := e.cryptoPending(e.verified("u1"), "c1")
	step := func(d time.Duration, want int) {
		t.Helper()
		e.clock.advance(d)
		e.svc.reconcile(ctx)
		if got := e.crypto.calls(tu.ProviderRef); got != want {
			t.Fatalf("depois de +%v: %d consultas, quer %d", d, got, want)
		}
	}
	step(3*time.Hour, 1)    // fora das 2 h do Stripe, ainda dentro dos 7 dias
	step(10*time.Minute, 1) // conferida há 10 min
	step(21*time.Minute, 2) // há 31 min
	e.crypto.getErr = errors.New("fora do ar")
	step(31*time.Minute, 3)
	step(time.Minute, 3) // erro também conta como conferência: não martela a API
	e.crypto.getErr = nil
	step(8*24*time.Hour, 3) // passou dos 7 dias
}

func TestVarreduraDasPagasPegaEstornoSemAviso(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	tu := e.pendingTopUp(t, me)
	e.stripe.set(tu.ProviderRef, paidFor(tu))
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	refunded := paidFor(tu)
	refunded.Refunds = []Refund{{Ref: "re_1", Cents: 1000, State: RefundDone}}
	e.stripe.set(tu.ProviderRef, refunded) // o aviso do estorno se perdeu
	step := func(d time.Duration, want int) {
		t.Helper()
		e.clock.advance(d)
		e.svc.reconcile(ctx)
		if got := e.stripe.calls(tu.ProviderRef); got != want {
			t.Fatalf("depois de +%v: %d consultas, quer %d", d, got, want)
		}
	}
	step(23*time.Hour, 1) // conferida há menos de 24 h
	step(2*time.Hour, 2)
	if got, _ := e.store.TopUp(ctx, tu.ID); got.Status != StatusRefunded || e.store.balances[me] != 0 {
		t.Fatalf("recarga = %+v, saldo %d", got, e.store.balances[me])
	}
}

func TestVarreduraNaoEmpacaEmProvedorDesligado(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	for i := range settledBatch {
		id := "np" + string(rune('a'+i))
		_ = e.store.CreateTopUp(ctx, TopUp{ID: id, UserID: me, Provider: ProviderNowPayments, AmountCents: 1000, CreatedAt: t0})
		tu := e.store.topUps[id]
		tu.Status, tu.PaidAt = StatusPaid, &t0
		e.store.topUps[id] = tu
	}
	e.clock.advance(time.Minute)
	tu := e.pendingTopUp(t, me)
	e.stripe.set(tu.ProviderRef, paidFor(tu))
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	e.clock.advance(25 * time.Hour)
	e.svc.reconcile(ctx) // as 20 da cripto (desligada) vêm antes
	e.svc.reconcile(ctx)
	if got := e.stripe.calls(tu.ProviderRef); got != 2 {
		t.Fatalf("a paga no Stripe ficou de fora da varredura: %d consultas", got)
	}
}

func TestReconcilePulaProvedorDesligado(t *testing.T) {
	e := newEnv(true, false)
	tu := e.pendingTopUp(t, e.verified("u1"))
	e.clock.advance(time.Hour)
	tu.Provider = ProviderNowPayments
	e.store.topUps[tu.ID] = tu
	e.svc.reconcile(ctx)
	if e.stripe.calls(tu.ProviderRef) != 0 {
		t.Fatal("não devia consultar")
	}
}

func TestRunParaComOContexto(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		e := newEnv(true, false)
		tu := e.pendingTopUp(t, e.verified("u1"))
		e.clock.advance(time.Hour)
		c, cancel := context.WithCancel(context.Background())
		done := make(chan struct{})
		go func() { e.svc.Run(c); close(done) }()
		time.Sleep(61 * time.Second)
		synctest.Wait()
		if e.stripe.calls(tu.ProviderRef) != 1 {
			t.Fatalf("chamadas = %d", e.stripe.calls(tu.ProviderRef))
		}
		cancel()
		<-done
	})
}

func TestRunSemProvedorVoltaNaHora(t *testing.T) {
	e := newEnv(false, false)
	e.svc.Run(context.Background())
}
