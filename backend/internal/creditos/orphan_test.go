package creditos

import (
	"context"
	"errors"
	"testing"
	"time"
)

// onlyTopUp: a única recarga gravada.
func (e *env) onlyTopUp(t *testing.T) TopUp {
	t.Helper()
	if len(e.store.topUps) != 1 {
		t.Fatalf("recargas = %+v", e.store.topUps)
	}
	for _, tu := range e.store.topUps {
		return tu
	}
	return TopUp{}
}

func TestPedidoCanceladoNoProvedorAindaMarcaAFalha(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	c, cancel := context.WithCancel(ctx)
	e.stripe.onCreate = cancel
	e.stripe.createErr = context.Canceled
	if _, err := e.svc.CreateTopUp(c, me, CreateInput{AmountCents: 1000}); err == nil {
		t.Fatal("devia falhar")
	}
	if got := e.onlyTopUp(t); got.Status != StatusFailed {
		t.Fatalf("recarga = %+v", got)
	}
}

func TestPedidoCanceladoDepoisDaCobrancaAindaGravaACobranca(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	c, cancel := context.WithCancel(ctx)
	e.stripe.onCreate = cancel
	if _, err := e.svc.CreateTopUp(c, me, CreateInput{AmountCents: 1000}); err != nil {
		t.Fatal(err)
	}
	if got := e.onlyTopUp(t); got.Status != StatusPending || got.ProviderRef == "" {
		t.Fatalf("recarga = %+v", got)
	}
}

// orphan grava uma recarga pendente sem cobrança (servidor caiu no meio).
func (e *env) orphan(userID, id string) {
	_ = e.store.CreateTopUp(ctx, TopUp{ID: id, UserID: userID, Provider: ProviderStripe, AmountCents: 1000,
		ExpiresAt: e.clock.now().Add(stripeTTL), CreatedAt: e.clock.now()})
}

func TestRecargaOrfaVencidaNaoTravaEViraFalha(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	for _, id := range []string{"o1", "o2", "o3"} {
		e.orphan(me, id)
	}
	if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000}); !errors.Is(err, ErrTooManyPending) {
		t.Fatalf("três no prazo ainda travam: %v", err)
	}
	e.clock.advance(3 * time.Hour) // venceram e saíram da janela de 2 h
	if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000}); err != nil {
		t.Fatalf("órfãs vencidas não contam: %v", err)
	}
	e.svc.reconcile(ctx)
	for _, id := range []string{"o1", "o2", "o3"} {
		if got, _ := e.store.TopUp(ctx, id); got.Status != StatusFailed {
			t.Fatalf("órfã %s = %+v", id, got)
		}
	}
	sent := e.pub.sent()
	if len(sent) != 3 || sent[0].typ != EventTopUp || sent[0].payload["status"] != "failed" {
		t.Fatalf("eventos = %+v", sent)
	}
}

func TestOrfaNoPrazoSegueEsperando(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	e.orphan(me, "o1")
	got, err := e.svc.TopUpStatus(ctx, me, "o1")
	if err != nil || got.Status != StatusPending {
		t.Fatalf("recarga = %+v, %v", got, err)
	}
}
