package creditos

import (
	"context"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
)

// inTx roda fn numa transação e confirma se fn não falhar.
func inTx(t *testing.T, w *Wallet, fn func(tx pgx.Tx) error) error {
	t.Helper()
	ctx := context.Background()
	tx, err := w.db.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	if err := fn(tx); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// ledgerSum: a soma do razão da pessoa (tem que bater com o saldo).
func ledgerSum(t *testing.T, w *Wallet, userID string) int64 {
	t.Helper()
	var sum int64
	if err := w.db.QueryRow(context.Background(), `SELECT COALESCE(SUM(valor_centavos), 0)::bigint FROM creditos_lancamentos WHERE user_id = $1`, userID).Scan(&sum); err != nil {
		t.Fatal(err)
	}
	return sum
}

// A carteira dos palpites: débito só com saldo que cubra (negativo não
// cobre), crédito idempotente pela chave, os dois na transação de quem
// chama (rollback desfaz) e só com os tipos dos palpites e o ajuste.
func TestWalletDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	w := NewWallet(db)
	repo := NewRepository(db)
	me := newDBUser(t, db)
	cleanupKeys(t, db, me)

	tu := newDBTopUp(t, db, repo, me, time.Now().UTC())
	if _, err := repo.Commit(ctx, tu.ID, StatusPending, paidChange(tu)); err != nil {
		t.Fatal(err)
	}
	var bal int64
	var ok bool
	err := inTx(t, w, func(tx pgx.Tx) (err error) {
		bal, ok, err = w.Debit(ctx, tx, me, 600, string(KindPalpiteStake), "p1:"+me+":0", "Ganha?")
		return err
	})
	if err != nil || !ok || bal != 400 {
		t.Fatalf("débito = %d %v %v", bal, ok, err)
	}
	err = inTx(t, w, func(tx pgx.Tx) (err error) {
		bal, ok, err = w.Debit(ctx, tx, me, 500, string(KindPalpiteStake), "p2:"+me+":0", "Ganha?")
		return err
	})
	if err != nil || ok || bal != 400 {
		t.Fatalf("débito sem saldo = %d %v %v", bal, ok, err)
	}
	if err := inTx(t, w, func(tx pgx.Tx) error {
		_, _, err := w.Debit(ctx, tx, me, 100, string(KindPalpiteStake), "p1:"+me+":0", "Ganha?")
		return err
	}); err == nil {
		t.Fatal("chave de débito repetida devia falhar")
	}

	for i := 0; i < 2; i++ {
		var inserted bool
		err = inTx(t, w, func(tx pgx.Tx) (err error) {
			bal, inserted, err = w.Credit(ctx, tx, me, 900, string(KindPalpitePayout), "p1:"+me, "Ganha?")
			return err
		})
		if err != nil || inserted != (i == 0) || bal != 1300 {
			t.Fatalf("crédito %d = %d %v %v", i, bal, inserted, err)
		}
	}

	// Rollback desfaz o lançamento e o saldo juntos.
	tx, _ := db.Begin(ctx)
	if _, _, err := w.Credit(ctx, tx, me, 100, string(KindPalpiteRefund), "p3:"+me, "x"); err != nil {
		t.Fatal(err)
	}
	tx.Rollback(ctx)
	if b, _ := w.Balance(ctx, nil, me); b != 1300 || ledgerSum(t, w, me) != 1300 {
		t.Fatalf("saldo = %d, razão = %d", b, ledgerSum(t, w, me))
	}

	for _, kind := range []EntryKind{KindTopUp, KindGift, KindRefund, KindTransferIn, "palpite_x"} {
		if err := inTx(t, w, func(tx pgx.Tx) error {
			_, _, err := w.Credit(ctx, tx, me, 100, string(kind), "k:"+me, "x")
			return err
		}); err == nil {
			t.Fatalf("crédito do tipo %s devia ser recusado", kind)
		}
	}
	if err := inTx(t, w, func(tx pgx.Tx) error {
		_, _, err := w.Debit(ctx, tx, me, 100, string(KindPalpitePayout), "k:"+me, "x")
		return err
	}); err == nil {
		t.Fatal("débito de tipo que não é aposta devia ser recusado")
	}
	if err := inTx(t, w, func(tx pgx.Tx) error {
		_, _, err := w.Credit(ctx, tx, me, 0, string(KindPalpitePayout), "zero:"+me, "x")
		return err
	}); err == nil {
		t.Fatal("crédito de zero devia ser recusado")
	}

	// Saldo negativo (estorno de pontos já gastos) não cobre nada.
	if _, err := db.Exec(ctx, `UPDATE creditos_saldos SET saldo_centavos = -50 WHERE user_id = $1`, me); err != nil {
		t.Fatal(err)
	}
	err = inTx(t, w, func(tx pgx.Tx) (err error) {
		bal, ok, err = w.Debit(ctx, tx, me, 100, string(KindPalpiteStake), "p4:"+me+":0", "x")
		return err
	})
	if err != nil || ok || bal != -50 {
		t.Fatalf("débito com saldo negativo = %d %v %v", bal, ok, err)
	}
}

// O crédito para uma conta que não existe mais entra sem dono e sem saldo
// (como a recarga de conta excluída).
func TestWalletCreditSemContaDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	w := NewWallet(db)
	gone := newDBUser(t, db)
	db.Exec(ctx, `DELETE FROM users WHERE id = $1`, gone)
	key := "palpite_premio:sem-conta:" + gone
	t.Cleanup(func() { db.Exec(ctx, `DELETE FROM creditos_lancamentos WHERE chave = $1`, key) })
	err := inTx(t, w, func(tx pgx.Tx) error {
		bal, inserted, err := w.Credit(ctx, tx, gone, 100, string(KindPalpitePayout), "sem-conta:"+gone, "x")
		if err == nil && (bal != 0 || !inserted) {
			t.Errorf("sem conta = %d %v", bal, inserted)
		}
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
}
