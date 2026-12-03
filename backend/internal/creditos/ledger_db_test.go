package creditos

import (
	"context"
	"errors"
	"testing"
	"time"
)

// O motivo da falha fica gravado com o status (e sai se o status muda sem
// motivo).
func TestMotivoDaFalhaDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	tu := newDBTopUp(t, db, repo, newDBUser(t, db), time.Now().UTC())
	res, err := repo.Commit(ctx, tu.ID, StatusPending, Change{Status: StatusFailed, Reason: ReasonPartial})
	if err != nil || res.Reason != ReasonPartial {
		t.Fatalf("commit = %+v, %v", res, err)
	}
	if got, _ := repo.TopUp(ctx, tu.ID); got.Status != StatusFailed || got.Reason != ReasonPartial {
		t.Fatalf("recarga = %+v", got)
	}
	if _, err := repo.Commit(ctx, tu.ID, StatusFailed, paidChange(tu)); err != nil {
		t.Fatal(err)
	}
	if got, _ := repo.TopUp(ctx, tu.ID); got.Status != StatusPaid || got.Reason != "" {
		t.Fatalf("paga depois = %+v", got)
	}
}

// A chave do gasto vale por pessoa: a de outra pessoa ou a de uma recarga
// não colide, e a mesma chave com outro valor é erro, não sucesso.
func TestDebitChavePorPessoaDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	now := time.Now().UTC()
	paid := func(userID string) TopUp {
		cleanupKeys(t, db, userID)
		tu := newDBTopUp(t, db, repo, userID, now)
		if _, err := repo.Commit(ctx, tu.ID, StatusPending, paidChange(tu)); err != nil {
			t.Fatal(err)
		}
		return tu
	}
	a, b := newDBUser(t, db), newDBUser(t, db)
	tuA := paid(a)
	paid(b)

	if bal, err := repo.Debit(ctx, a, 100, "aposta:1", "teste"); err != nil || bal != 900 {
		t.Fatalf("primeiro gasto = %d, %v", bal, err)
	}
	if bal, err := repo.Debit(ctx, a, 100, "aposta:1", "teste"); err != nil || bal != 900 {
		t.Fatalf("repetido = %d, %v", bal, err)
	}
	if _, err := repo.Debit(ctx, a, 200, "aposta:1", "teste"); !errors.Is(err, ErrKeyReused) {
		t.Fatalf("mesma chave, outro valor: %v", err)
	}
	if bal, err := repo.Debit(ctx, b, 100, "aposta:1", "teste"); err != nil || bal != 900 {
		t.Fatalf("mesma chave de outra pessoa = %d, %v", bal, err)
	}
	if bal, err := repo.Debit(ctx, a, 100, "recarga:"+tuA.ID, "teste"); err != nil || bal != 800 {
		t.Fatalf("chave igual à da recarga = %d, %v", bal, err)
	}
	if got, _ := repo.Balance(ctx, a); got != 800 {
		t.Fatalf("saldo de a = %d", got)
	}
}
