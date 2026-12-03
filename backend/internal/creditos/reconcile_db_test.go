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
		if err := repo.SetCharge(ctx, tu.ID, tu.ProviderRef, "", nil, tu.ExpiresAt); err != nil {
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
