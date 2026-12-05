package creditos

import (
	"context"
	"testing"
	"time"
)

// commitPlan aplica no banco o plano da cobrança st para a recarga gravada.
func commitPlan(t *testing.T, repo *Repository, tu TopUp, st ChargeState) {
	t.Helper()
	ctx := context.Background()
	cur, err := repo.TopUp(ctx, tu.ID)
	if err != nil {
		t.Fatal(err)
	}
	have, _ := repo.EntryKeys(ctx, tu.ID)
	c, _ := Plan(cur, st, have)
	if _, err := repo.Commit(ctx, tu.ID, cur.Status, c); err != nil {
		t.Fatal(err)
	}
}

// A lista de parciais da tela: as falhas por chegar menos e as que
// entraram pela metade (até completar), nos últimos 7 dias.
func TestParciaisDaTelaDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	me := newDBUser(t, db)
	now := time.Now().UTC()
	failed := chargedTopUp(t, db, repo, me, ProviderNowPayments)
	commitPlan(t, repo, failed, partialFor(failed, "10", ""))
	credited := chargedTopUp(t, db, repo, me, ProviderNowPayments)
	commitPlan(t, repo, credited, partialFor(credited, "10", "7"))
	completed := chargedTopUp(t, db, repo, me, ProviderNowPayments)
	commitPlan(t, repo, completed, partialFor(completed, "10", "7"))
	commitPlan(t, repo, completed, finishedFor(completed))
	full := chargedTopUp(t, db, repo, me, ProviderNowPayments)
	commitPlan(t, repo, full, finishedFor(full))

	list, err := repo.PartialOf(ctx, me, now.Add(-time.Hour))
	if err != nil {
		t.Fatal(err)
	}
	byID := map[string]TopUp{}
	for _, tu := range list {
		byID[tu.ID] = tu
	}
	if len(list) != 2 || byID[failed.ID].Status != StatusFailed || byID[credited.ID].CreditedCents != 700 {
		t.Fatalf("parciais = %+v", list)
	}
}

// O extrato marca o crédito proporcional (o app diz "(parcial)"); a
// diferença e o crédito cheio não.
func TestExtratoMarcaOParcialDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	me := newDBUser(t, db)
	tu := chargedTopUp(t, db, repo, me, ProviderNowPayments)
	commitPlan(t, repo, tu, partialFor(tu, "10", "7"))
	commitPlan(t, repo, tu, finishedFor(tu))
	full := chargedTopUp(t, db, repo, me, ProviderNowPayments)
	commitPlan(t, repo, full, finishedFor(full))
	list, err := repo.Entries(ctx, me, 0, 10)
	if err != nil || len(list) != 3 {
		t.Fatalf("extrato = %+v, %v", list, err)
	}
	for _, e := range list {
		if want := e.Key == "recarga:"+tu.ID; e.Partial != want {
			t.Errorf("%s (%d): parcial = %v", e.Key, e.AmountCents, e.Partial)
		}
	}
}

// O acerto das parciais antigas: falhas por chegar menos na cripto, dos
// últimos 7 dias, no máximo a cada 30 min, a conferida há mais tempo antes.
func TestParciaisParaAcertoDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	me := newDBUser(t, db)
	// Longe no futuro: o que outros testes deixarem no banco não entra.
	base := time.Now().UTC().Truncate(time.Millisecond).AddDate(60, 0, 0)
	failedAt := func(provider, reason string, ago, checkedAgo time.Duration) TopUp {
		tu := dbTopUp(t, db, repo, me, provider, base.Add(-ago), true)
		var checked *time.Time
		if checkedAgo > 0 {
			c := base.Add(-checkedAgo)
			checked = &c
		}
		if _, err := db.Exec(ctx, `UPDATE creditos_recargas SET status = 'failed', motivo = $2, conferido_em = $3 WHERE id = $1`,
			tu.ID, reason, checked); err != nil {
			t.Fatal(err)
		}
		return tu
	}
	day := 24 * time.Hour
	never := failedAt(ProviderNowPayments, ReasonPartial, 3*day, 0)
	stale := failedAt(ProviderNowPayments, ReasonPartial, 6*day, time.Hour)
	failedAt(ProviderNowPayments, ReasonPartial, day, 10*time.Minute) // conferida há pouco
	failedAt(ProviderNowPayments, ReasonPartial, 8*day, 0)            // passou dos 7 dias
	failedAt(ProviderNowPayments, "", day, 0)                         // falha comum
	failedAt(ProviderStripe, ReasonPartial, day, 0)                   // não é cripto
	if due, err := repo.DuePartial(ctx, base, 10); err != nil || !sameIDs(due, never, stale) {
		t.Fatalf("parciais = %v, %v; quer %v", ids(due), err, ids([]TopUp{never, stale}))
	}
	if due, err := repo.DuePartial(ctx, base, 1); err != nil || !sameIDs(due, never) {
		t.Fatalf("com limite = %v, %v", ids(due), err)
	}
}
