package creditos

import (
	"encoding/json"
	"strings"
	"testing"
	"time"
)

// failedPartial: uma recarga em cripto que falhou por chegar menos (antes
// da regra do proporcional), criada agora no relógio do env.
func (e *env) failedPartial(t *testing.T, userID, id string) TopUp {
	t.Helper()
	tu := e.cryptoPending(userID, id)
	e.crypto.set(tu.ProviderRef, partialFor(tu, "10", ""))
	if err := e.svc.SyncByProviderRef(ctx, ProviderNowPayments, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	got, _ := e.store.TopUp(ctx, id)
	if got.Status != StatusFailed || got.Reason != ReasonPartial {
		t.Fatalf("recarga = %+v", got)
	}
	return got
}

// A reconferência acerta as parciais que já tinham falhado: entra o
// proporcional sem ninguém mexer, com espaço de 30 min entre consultas.
func TestReconcileAcertaParciaisAntigas(t *testing.T) {
	e := newEnv(false, true)
	me := e.verified("u1")
	tu := e.failedPartial(t, me, "c1")
	calls := e.crypto.calls(tu.ProviderRef)
	e.clock.advance(3 * 24 * time.Hour)
	e.svc.reconcile(ctx)
	if got := e.crypto.calls(tu.ProviderRef); got != calls+1 {
		t.Fatalf("consultas = %d, quer %d", got, calls+1)
	}
	e.clock.advance(10 * time.Minute)
	e.svc.reconcile(ctx)
	if got := e.crypto.calls(tu.ProviderRef); got != calls+1 {
		t.Fatalf("conferida há 10 min não é consultada de novo: %d", got)
	}
	e.crypto.set(tu.ProviderRef, partialFor(tu, "10", "7"))
	e.clock.advance(21 * time.Minute)
	e.svc.reconcile(ctx)
	got, _ := e.store.TopUp(ctx, tu.ID)
	if bal, _ := e.store.Balance(ctx, me); bal != 700 || got.Status != StatusPaid || got.Reason != ReasonPartial || got.CreditedCents != 700 {
		t.Fatalf("saldo %d, recarga %+v", bal, got)
	}
}

// Uma rodada acerta no máximo partialBatch parciais.
func TestReconcileAcertaParciaisComLimite(t *testing.T) {
	e := newEnv(false, true)
	me := e.verified("u1")
	var list []TopUp
	for i := range partialBatch + 1 {
		list = append(list, e.failedPartial(t, me, "c"+string(rune('a'+i))))
	}
	e.clock.advance(time.Hour)
	before := 0
	for _, tu := range list {
		before += e.crypto.calls(tu.ProviderRef)
	}
	e.svc.reconcile(ctx)
	after := 0
	for _, tu := range list {
		after += e.crypto.calls(tu.ProviderRef)
	}
	if after-before != partialBatch {
		t.Fatalf("consultas na rodada = %d, quer %d", after-before, partialBatch)
	}
}

// O app sabe quanto entrou: o aviso da recarga e a lista de parciais levam
// credited_cents.
func TestParcialCreditadaChegaAoApp(t *testing.T) {
	e := newEnv(false, true)
	me := e.verified("u1")
	tu := e.cryptoPending(me, "c1")
	e.crypto.set(tu.ProviderRef, partialFor(tu, "10", "7"))
	if err := e.svc.SyncByProviderRef(ctx, ProviderNowPayments, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	var topUpEvent *sentEvent
	for _, ev := range e.pub.sent() {
		if ev.typ == EventTopUp {
			topUpEvent = &ev
		}
	}
	if topUpEvent == nil || topUpEvent.payload["status"] != "paid" || topUpEvent.payload["reason"] != "partial" || topUpEvent.payload["credited_cents"] != float64(700) {
		t.Fatalf("eventos = %+v", e.pub.sent())
	}
	v, err := e.svc.View(ctx, me)
	if err != nil || len(v.Partial) != 1 {
		t.Fatalf("parciais = %+v, %v", v.Partial, err)
	}
	raw, _ := json.Marshal(v.Partial[0])
	if !strings.Contains(string(raw), `"credited_cents":700`) || !strings.Contains(string(raw), `"status":"paid"`) {
		t.Fatalf("parcial = %s", raw)
	}
	e.crypto.set(tu.ProviderRef, finishedFor(tu))
	if err := e.svc.SyncByProviderRef(ctx, ProviderNowPayments, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	if v, _ := e.svc.View(ctx, me); len(v.Partial) != 0 || v.BalanceCents != 1000 {
		t.Fatalf("completa sai da lista: %+v, saldo %d", v.Partial, v.BalanceCents)
	}
}

// Com os pontos inteiros na compra, a cripto que chega a menos é o único
// jeito de o saldo ter fração: entra o proporcional exato (3,33 pontos de
// uma compra de 10) e o saldo mostra os centavos.
func TestParcialDeixaSaldoFracionado(t *testing.T) {
	e := newEnv(false, true)
	me := e.verified("u1")
	tu := e.cryptoPending(me, "c1")
	e.crypto.set(tu.ProviderRef, partialFor(tu, "3", "1"))
	if err := e.svc.SyncByProviderRef(ctx, ProviderNowPayments, tu.ProviderRef); err != nil {
		t.Fatal(err)
	}
	if v, err := e.svc.View(ctx, me); err != nil || v.BalanceCents != 333 {
		t.Fatalf("saldo = %d, %v", v.BalanceCents, err)
	}
}
