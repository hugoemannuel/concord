package palpite

import (
	"context"
	"testing"
	"time"

	"gin-quickstart/backend/internal/creditos"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Compras, estornos e disputas de verdade (o módulo de créditos, pela API
// pública dele) para os testes da fronteira: o palpite joga com os pontos
// comprados.

var paidAt = time.Date(2026, 12, 6, 12, 0, 0, 0, time.UTC)

// buyPoints: uma recarga paga de cents para userID (o crédito entra no razão
// como numa compra real). Devolve a recarga já paga.
func buyPoints(t *testing.T, db *pgxpool.Pool, userID string, cents int) creditos.TopUp {
	t.Helper()
	ctx := context.Background()
	repo := creditos.NewRepository(db)
	tu := creditos.TopUp{ID: uuid.NewString(), UserID: userID, Provider: creditos.ProviderStripePix, Method: creditos.MethodPix,
		AmountCents: cents, Status: creditos.StatusPending, CreatedAt: paidAt, ExpiresAt: paidAt.Add(30 * time.Minute)}
	if err := repo.CreateTopUp(ctx, tu); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM creditos_lancamentos WHERE recarga_id = $1`, tu.ID)
		db.Exec(ctx, `DELETE FROM creditos_recargas WHERE id = $1`, tu.ID)
	})
	st := creditos.ChargeState{Status: creditos.StatusPaid, PaymentRef: "pi_" + tu.ID, Method: creditos.MethodPix, PaidAt: &paidAt}
	return commitCharge(t, db, tu, st)
}

// refundAll: o estorno concluído da recarga inteira.
func refundAll(t *testing.T, db *pgxpool.Pool, tu creditos.TopUp) creditos.TopUp {
	t.Helper()
	st := creditos.ChargeState{Status: creditos.StatusPaid, PaymentRef: tu.PaymentRef, PaidAt: &paidAt,
		Refunds: []creditos.Refund{{Ref: "re_" + tu.ID, Cents: tu.AmountCents, State: creditos.RefundDone}}}
	return commitCharge(t, db, tu, st)
}

// disputeAll: a disputa (chargeback) com o valor retirado.
func disputeAll(t *testing.T, db *pgxpool.Pool, tu creditos.TopUp) creditos.TopUp {
	t.Helper()
	st := creditos.ChargeState{Status: creditos.StatusPaid, PaymentRef: tu.PaymentRef, PaidAt: &paidAt,
		Dispute: &creditos.Dispute{Ref: "dp_" + tu.ID, Cents: tu.AmountCents, Withdrawn: true}}
	return commitCharge(t, db, tu, st)
}

// commitCharge aplica o estado da cobrança na recarga (Plan → Commit, como a
// conferência no provedor faz) e devolve a recarga como ficou.
func commitCharge(t *testing.T, db *pgxpool.Pool, tu creditos.TopUp, st creditos.ChargeState) creditos.TopUp {
	t.Helper()
	ctx := context.Background()
	repo := creditos.NewRepository(db)
	cur, err := repo.TopUp(ctx, tu.ID)
	if err != nil {
		t.Fatal(err)
	}
	have, err := repo.EntryKeys(ctx, tu.ID)
	if err != nil {
		t.Fatal(err)
	}
	change, ok := creditos.Plan(cur, st, have)
	if !ok {
		t.Fatalf("plano recusado para %s", tu.ID)
	}
	if _, err := repo.Commit(ctx, tu.ID, cur.Status, change); err != nil {
		t.Fatal(err)
	}
	out, err := repo.TopUp(ctx, tu.ID)
	if err != nil {
		t.Fatal(err)
	}
	return out
}

// ledgerTotals: para estas pessoas, a soma dos saldos, a soma dos
// lançamentos de compra e ajuste, e o que está em palpites abertos ou
// travados (tudo em centavos).
func ledgerTotals(t *testing.T, db *pgxpool.Pool, users []string) (balances, boughtAndAdjusted, held int64) {
	t.Helper()
	err := db.QueryRow(context.Background(), `
		SELECT
			COALESCE((SELECT SUM(saldo_centavos) FROM creditos_saldos WHERE user_id = ANY($1::uuid[])), 0)::bigint,
			COALESCE((SELECT SUM(valor_centavos) FROM creditos_lancamentos
				WHERE user_id = ANY($1::uuid[]) AND tipo IN ('recarga', 'presente', 'ajuste')), 0)::bigint,
			(COALESCE((SELECT SUM(a.pontos) FROM palpite_apostas a JOIN palpites p ON p.id = a.palpite_id
				WHERE a.user_id = ANY($1::uuid[]) AND p.status IN ('open', 'locked')), 0) * 100)::bigint`, users).
		Scan(&balances, &boughtAndAdjusted, &held)
	if err != nil {
		t.Fatal(err)
	}
	return balances, boughtAndAdjusted, held
}

// assertConserved: saldos + o que está em palpites = comprado + ajustes, e o
// saldo de cada pessoa bate com o razão dela.
func assertConserved(t *testing.T, db *pgxpool.Pool, repo *Repository, users []string) {
	t.Helper()
	bal, in, held := ledgerTotals(t, db, users)
	if bal+held != in {
		t.Fatalf("saldos %d + em jogo %d != comprado e ajustes %d", bal, held, in)
	}
	for _, u := range users {
		balanceCents(t, repo, u)
	}
}
