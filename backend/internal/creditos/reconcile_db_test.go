package creditos

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// dbTopUp grava uma recarga pendente de 1000 do provedor, com cobrança
// (ref = true) ou órfã, e a apaga no fim.
func dbTopUp(t *testing.T, db *pgxpool.Pool, repo *Repository, userID, provider string, created time.Time, ref bool) TopUp {
	t.Helper()
	ctx := context.Background()
	tu := TopUp{ID: uuid.NewString(), UserID: userID, Provider: provider, AmountCents: 1000, ExpiresAt: created.Add(30 * time.Minute), CreatedAt: created}
	if err := repo.CreateTopUp(ctx, tu); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM creditos_lancamentos WHERE recarga_id = $1`, tu.ID)
		db.Exec(ctx, `DELETE FROM creditos_recargas WHERE id = $1`, tu.ID)
	})
	if ref {
		tu.ProviderRef = "ref_" + tu.ID
		if err := repo.SetCharge(ctx, tu.ID, Charge{Ref: tu.ProviderRef, ExpiresAt: tu.ExpiresAt}); err != nil {
			t.Fatal(err)
		}
	}
	tu.Status = StatusPending
	return tu
}

func ids(list []TopUp) []string {
	out := make([]string, len(list))
	for i, t := range list {
		out[i] = t.ID
	}
	return out
}

func sameIDs(got []TopUp, want ...TopUp) bool {
	if len(got) != len(want) {
		return false
	}
	for i := range got {
		if got[i].ID != want[i].ID {
			return false
		}
	}
	return true
}

func TestReconferenciaDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	// Longe no futuro: o que outros testes deixarem no banco não entra.
	base := now.AddDate(50, 0, 0)

	t.Run("vencidas dentro da janela", func(t *testing.T) {
		me := newDBUser(t, db)
		dbTopUp(t, db, repo, me, ProviderStripe, base.Add(-3*time.Hour), true) // fora da janela
		a := dbTopUp(t, db, repo, me, ProviderStripe, base.Add(-90*time.Minute), true)
		b := dbTopUp(t, db, repo, me, ProviderStripe, base.Add(-60*time.Minute), true)
		dbTopUp(t, db, repo, me, ProviderStripe, base.Add(-60*time.Minute+time.Second), true) // cortada pelo limite
		dbTopUp(t, db, repo, me, ProviderStripe, base.Add(-10*time.Minute), true)             // ainda no prazo
		if due, err := repo.DuePending(ctx, base, 2); err != nil || !sameIDs(due, a, b) {
			t.Fatalf("vencidas = %v, %v", ids(due), err)
		}
	})

	t.Run("cripto até 7 dias, a cada 30 min, conferida há mais tempo antes", func(t *testing.T) {
		me := newDBUser(t, db)
		touch := func(tu TopUp, ago time.Duration) {
			if err := repo.Touch(ctx, tu.ID, base.Add(-ago)); err != nil {
				t.Fatal(err)
			}
		}
		never := dbTopUp(t, db, repo, me, ProviderNowPayments, base.Add(-3*time.Hour), true)
		old := dbTopUp(t, db, repo, me, ProviderNowPayments, base.Add(-2*24*time.Hour), true)
		touch(old, 2*time.Hour)
		older := dbTopUp(t, db, repo, me, ProviderNowPayments, base.Add(-6*24*time.Hour), true)
		touch(older, 31*time.Minute)
		touch(dbTopUp(t, db, repo, me, ProviderNowPayments, base.Add(-3*time.Hour), true), 10*time.Minute) // conferida há pouco
		dbTopUp(t, db, repo, me, ProviderNowPayments, base.Add(-8*24*time.Hour), true)                     // passou dos 7 dias
		dbTopUp(t, db, repo, me, ProviderStripe, base.Add(-3*time.Hour), true)                             // Stripe: só 2 h
		if due, err := repo.DuePending(ctx, base, 10); err != nil || !sameIDs(due, never, old, older) {
			t.Fatalf("vencidas = %v, %v; quer %v", ids(due), err, ids([]TopUp{never, old, older}))
		}
	})

	t.Run("varredura das pagas: 120 dias, a cada 24 h, conferida há mais tempo antes", func(t *testing.T) {
		me := newDBUser(t, db)
		settledAt := func(status Status, paidAgo time.Duration, checkedAgo time.Duration) TopUp {
			tu := dbTopUp(t, db, repo, me, ProviderStripe, base.Add(-paidAgo), true)
			var checked *time.Time
			if checkedAgo > 0 {
				c := base.Add(-checkedAgo)
				checked = &c
			}
			if _, err := db.Exec(ctx, `UPDATE creditos_recargas SET status = $2, pago_em = $3, conferido_em = $4 WHERE id = $1`,
				tu.ID, status, base.Add(-paidAgo), checked); err != nil {
				t.Fatal(err)
			}
			return tu
		}
		day := 24 * time.Hour
		never := settledAt(StatusPaid, 10*day, 0)
		disputed := settledAt(StatusDisputed, 100*day, 25*time.Hour)
		settledAt(StatusPaid, 5*day, 2*time.Hour) // conferida há pouco
		settledAt(StatusPaid, 121*day, 0)         // paga há mais de 120 dias
		settledAt(StatusRefunded, day, 0)         // estornada: nada mais a tirar
		stale := settledAt(StatusPaid, 3*day, 48*time.Hour)
		if due, err := repo.DueSettled(ctx, base, 10); err != nil || !sameIDs(due, never, stale, disputed) {
			t.Fatalf("pagas = %v, %v; quer %v", ids(due), err, ids([]TopUp{never, stale, disputed}))
		}
		if due, err := repo.DueSettled(ctx, base, 2); err != nil || !sameIDs(due, never, stale) {
			t.Fatalf("com limite = %v, %v", ids(due), err)
		}
	})

	t.Run("órfã vencida é alcançada fora da janela e não conta", func(t *testing.T) {
		me := newDBUser(t, db)
		orphan := dbTopUp(t, db, repo, me, ProviderStripe, base.Add(-3*time.Hour), false)
		dbTopUp(t, db, repo, me, ProviderStripe, base.Add(-8*24*time.Hour), false) // órfã velha demais
		if due, err := repo.DuePending(ctx, base, 10); err != nil || !sameIDs(due, orphan) {
			t.Fatalf("vencidas = %v, %v", ids(due), err)
		}
		if n, err := repo.CountPending(ctx, me, base); err != nil || n != 0 {
			t.Fatalf("vencidas não contam: %d, %v", n, err)
		}
		dbTopUp(t, db, repo, me, ProviderStripe, base, true)
		if n, err := repo.CountPending(ctx, me, base); err != nil || n != 1 {
			t.Fatalf("no prazo conta: %d, %v", n, err)
		}
	})
}
