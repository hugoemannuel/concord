package creditos

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// newDBTopUpWith grava a recarga pendente dada (com os campos que vierem) e
// a apaga no fim.
func newDBTopUpWith(t *testing.T, db *pgxpool.Pool, repo *Repository, tu TopUp) TopUp {
	t.Helper()
	ctx := context.Background()
	if tu.ID == "" {
		tu.ID = uuid.NewString()
	}
	if tu.AmountCents == 0 {
		tu.AmountCents = 1000
	}
	if tu.CreatedAt.IsZero() {
		tu.CreatedAt = time.Now().UTC()
	}
	if tu.ExpiresAt.IsZero() {
		tu.ExpiresAt = tu.CreatedAt.Add(30 * time.Minute)
	}
	if err := repo.CreateTopUp(ctx, tu); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM creditos_lancamentos WHERE recarga_id = $1`, tu.ID)
		db.Exec(ctx, `DELETE FROM creditos_recargas WHERE id = $1`, tu.ID)
	})
	tu.Status = StatusPending
	return tu
}

func TestPixNoAppDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)

	t.Run("o Pix e o meio ficam gravados e a recarga reabre igual", func(t *testing.T) {
		me := newDBUser(t, db)
		tu := newDBTopUpWith(t, db, repo, TopUp{UserID: me, Provider: ProviderStripePix, Method: MethodPix})
		exp := time.Now().Add(30 * time.Minute).UTC().Truncate(time.Second)
		ch := Charge{Ref: "pi_" + tu.ID, URL: "https://payments.stripe.com/qr/instructions/x", ExpiresAt: exp, Pix: pixQR}
		if err := repo.SetCharge(ctx, tu.ID, ch); err != nil {
			t.Fatal(err)
		}
		got, err := repo.TopUpByProviderRef(ctx, ProviderStripePix, ch.Ref)
		if err != nil || got.ID != tu.ID || got.Method != MethodPix || got.Pix == nil || *got.Pix != *pixQR || got.URL != ch.URL || !got.ExpiresAt.Equal(exp) {
			t.Fatalf("recarga = %+v, %v", got, err)
		}
		list, err := repo.PendingOf(ctx, me)
		if err != nil || len(list) != 1 || list[0].Pix == nil || *list[0].Pix != *pixQR {
			t.Fatalf("pendentes = %+v, %v", list, err)
		}
		// O pagamento que entra não troca o meio já gravado.
		if _, err := repo.Commit(ctx, tu.ID, StatusPending, Change{Status: StatusPaid, Method: "card", PaymentRef: ch.Ref, PaidAt: &paidAt}); err != nil {
			t.Fatal(err)
		}
		if got, _ := repo.TopUp(ctx, tu.ID); got.Method != MethodPix || got.PaymentRef != ch.Ref {
			t.Fatalf("depois de pago = %+v", got)
		}
	})

	t.Run("recarga sem Pix nem meio continua como antes", func(t *testing.T) {
		me := newDBUser(t, db)
		tu := newDBTopUpWith(t, db, repo, TopUp{UserID: me, Provider: ProviderStripe})
		got, err := repo.TopUp(ctx, tu.ID)
		if err != nil || got.Pix != nil || got.Method != "" {
			t.Fatalf("recarga = %+v, %v", got, err)
		}
	})

	t.Run("pendente de presente traz o nome de quem ganha", func(t *testing.T) {
		me, friend := newDBUser(t, db), newDBUser(t, db)
		if _, err := db.Exec(ctx, `UPDATE users SET display_name = 'Ana Amiga' WHERE id = $1`, friend); err != nil {
			t.Fatal(err)
		}
		newDBTopUpWith(t, db, repo, TopUp{UserID: me, Provider: ProviderStripe, BeneficiaryID: friend, Gift: true})
		list, err := repo.PendingOf(ctx, me)
		if err != nil || len(list) != 1 || list[0].GiftToName != "Ana Amiga" || list[0].BeneficiaryID != friend {
			t.Fatalf("pendentes = %+v, %v", list, err)
		}
	})

	t.Run("parciais dos últimos dias", func(t *testing.T) {
		me := newDBUser(t, db)
		now := time.Now().UTC()
		recent := newDBTopUpWith(t, db, repo, TopUp{UserID: me, Provider: ProviderNowPayments, Method: MethodCrypto, CreatedAt: now.Add(-time.Hour)})
		old := newDBTopUpWith(t, db, repo, TopUp{UserID: me, Provider: ProviderNowPayments, Method: MethodCrypto, CreatedAt: now.Add(-10 * 24 * time.Hour)})
		plain := newDBTopUpWith(t, db, repo, TopUp{UserID: me, Provider: ProviderNowPayments, Method: MethodCrypto, CreatedAt: now.Add(-time.Hour)})
		for _, tu := range []TopUp{recent, old} {
			if _, err := repo.Commit(ctx, tu.ID, StatusPending, Change{Status: StatusFailed, Reason: ReasonPartial}); err != nil {
				t.Fatal(err)
			}
		}
		if _, err := repo.Commit(ctx, plain.ID, StatusPending, Change{Status: StatusFailed}); err != nil {
			t.Fatal(err)
		}
		list, err := repo.PartialOf(ctx, me, now.Add(-partialWindow))
		if err != nil || len(list) != 1 || list[0].ID != recent.ID || list[0].Reason != ReasonPartial {
			t.Fatalf("parciais = %+v, %v", list, err)
		}
	})
}
