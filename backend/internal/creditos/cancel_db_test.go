package creditos

import (
	"context"
	"sync"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
)

// twoServices: dois serviços no mesmo banco e nos mesmos provedores falsos,
// como dois processos (a trava em memória de um não vale para o outro: só
// o Commit protege).
func twoServices(repo *Repository, providers map[string]Provider) (*Service, *Service) {
	a := NewService(repo, &fakePublisher{}, providers, Options{})
	b := NewService(repo, &fakePublisher{}, providers, Options{})
	return a, b
}

// chargedTopUp grava uma recarga pendente com cobrança no provedor dado.
func chargedTopUp(t *testing.T, db *pgxpool.Pool, repo *Repository, userID, provider string) TopUp {
	t.Helper()
	tu := newDBTopUpWith(t, db, repo, TopUp{UserID: userID, Provider: provider})
	tu.ProviderRef = "ref_" + tu.ID
	if err := repo.SetCharge(context.Background(), tu.ID, Charge{Ref: tu.ProviderRef, ExpiresAt: tu.ExpiresAt}); err != nil {
		t.Fatal(err)
	}
	return tu
}

func creditedOnce(t *testing.T, db *pgxpool.Pool, repo *Repository, userID string, tu TopUp, want Status) {
	t.Helper()
	ctx := context.Background()
	var n int
	if err := db.QueryRow(ctx, `SELECT COUNT(*) FROM creditos_lancamentos WHERE recarga_id = $1`, tu.ID).Scan(&n); err != nil {
		t.Fatal(err)
	}
	got, _ := repo.TopUp(ctx, tu.ID)
	if bal, _ := repo.Balance(ctx, userID); n != 1 || bal != int64(tu.AmountCents) || got.Status != want {
		t.Fatalf("lançamentos %d, saldo %d, status %s", n, bal, got.Status)
	}
}

func TestCancelarCorrendoComOPagamentoDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)

	t.Run("Pix pago no Stripe: cancelar e o aviso juntos creditam uma vez", func(t *testing.T) {
		pix := newFakeProvider()
		a, b := twoServices(repo, map[string]Provider{ProviderStripePix: pix})
		for range 5 {
			me := newDBUser(t, db)
			tu := chargedTopUp(t, db, repo, me, ProviderStripePix)
			pix.set(tu.ProviderRef, paidFor(tu))
			var wg sync.WaitGroup
			for range 4 {
				wg.Go(func() { _, _ = a.CancelTopUp(ctx, me, tu.ID) })
				wg.Go(func() { _ = b.SyncByPaymentIntent(ctx, tu.ProviderRef) })
			}
			wg.Wait()
			creditedOnce(t, db, repo, me, tu, StatusPaid)
		}
	})

	t.Run("cripto fechada do nosso lado enquanto o dinheiro chega", func(t *testing.T) {
		crypto := newFakeProvider()
		a, b := twoServices(repo, map[string]Provider{ProviderNowPayments: noCancel{crypto}})
		for range 5 {
			me := newDBUser(t, db)
			tu := chargedTopUp(t, db, repo, me, ProviderNowPayments)
			var wg sync.WaitGroup
			wg.Go(func() { _, _ = a.CancelTopUp(ctx, me, tu.ID) })
			wg.Go(func() {
				crypto.set(tu.ProviderRef, paidFor(tu))
				_ = b.SyncByProviderRef(ctx, ProviderNowPayments, tu.ProviderRef)
			})
			wg.Wait()
			// O aviso pode ter vindo antes do pagamento aparecer: chega de novo.
			if err := b.SyncByProviderRef(ctx, ProviderNowPayments, tu.ProviderRef); err != nil {
				t.Fatal(err)
			}
			creditedOnce(t, db, repo, me, tu, StatusPaid)
		}
	})

	t.Run("cancelada no Stripe e repetida: expired, sem lançamento", func(t *testing.T) {
		pix := newFakeProvider()
		a, b := twoServices(repo, map[string]Provider{ProviderStripePix: pix})
		me := newDBUser(t, db)
		tu := chargedTopUp(t, db, repo, me, ProviderStripePix)
		var wg sync.WaitGroup
		for range 4 {
			wg.Go(func() { _, _ = a.CancelTopUp(ctx, me, tu.ID) })
			wg.Go(func() { _, _ = b.CancelTopUp(ctx, me, tu.ID) })
		}
		wg.Wait()
		got, _ := repo.TopUp(ctx, tu.ID)
		if bal, _ := repo.Balance(ctx, me); got.Status != StatusExpired || got.Reason != ReasonCanceled || bal != 0 {
			t.Fatalf("recarga %s/%s, saldo %d", got.Status, got.Reason, bal)
		}
		if n, _ := repo.CountPending(ctx, me, got.CreatedAt); n != 0 {
			t.Fatalf("ainda conta para o limite: %d", n)
		}
	})
}
