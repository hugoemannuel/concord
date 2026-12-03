package creditos

import (
	"context"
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
