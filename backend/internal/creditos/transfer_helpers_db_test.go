package creditos

import (
	"context"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Ajudas dos testes de envio de pontos num Postgres de verdade.

// buyOwn: uma compra paga de cents para a própria pessoa (Pix no app).
func buyOwn(t *testing.T, db *pgxpool.Pool, repo *Repository, userID string, cents int) TopUp {
	t.Helper()
	tu := newDBTopUpWith(t, db, repo, TopUp{UserID: userID, Provider: ProviderStripePix, Method: MethodPix, AmountCents: cents})
	commitPlan(t, repo, tu, ownPaid(tu))
	return tu
}

// ownPaid: o provedor diz que a recarga foi paga.
func ownPaid(tu TopUp) ChargeState {
	return ChargeState{Status: StatusPaid, PaymentRef: "pi_" + tu.ID, Method: MethodPix, PaidAt: &paidAt}
}

// walletCredit lança um crédito pela carteira dos palpites (prêmio,
// devolução, ajuste) com a referência dada ("" = uma nova).
func walletCredit(t *testing.T, db *pgxpool.Pool, userID string, kind EntryKind, cents int64, ref string) {
	t.Helper()
	if ref == "" {
		ref = uuid.NewString()
	}
	w := NewWallet(db)
	err := inTx(t, w, func(tx pgx.Tx) error {
		_, _, err := w.Credit(context.Background(), tx, userID, cents, string(kind), ref, "teste")
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
}

// walletStake: pontos que vão para um palpite (e se perdem).
func walletStake(t *testing.T, db *pgxpool.Pool, userID string, cents int64) {
	t.Helper()
	w := NewWallet(db)
	err := inTx(t, w, func(tx pgx.Tx) error {
		_, ok, err := w.Debit(context.Background(), tx, userID, cents, string(KindPalpiteStake), uuid.NewString(), "teste")
		if err == nil && !ok {
			t.Fatalf("o saldo de %s não cobre %d", userID, cents)
		}
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
}

// person: uma conta com a limpeza dos lançamentos sem recarga.
func person(t *testing.T, db *pgxpool.Pool) string {
	t.Helper()
	id := newDBUser(t, db)
	cleanupKeys(t, db, id)
	return id
}

// mustSend: um envio que tem que passar.
func mustSend(t *testing.T, repo *Repository, from, to string, cents int, key string) {
	t.Helper()
	if _, err := repo.Transfer(context.Background(), TransferRequest{From: from, To: to, Cents: cents, Key: key}); err != nil {
		t.Fatalf("envio %s: %v", key, err)
	}
}
