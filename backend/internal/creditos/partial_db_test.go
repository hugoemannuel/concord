package creditos

import (
	"context"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// partialFor: a NOWPayments diz que o pagamento da recarga chegou a menos
// (esperado e recebido na moeda do pagamento).
func partialFor(tu TopUp, expected, received string) ChargeState {
	now := time.Now()
	return ChargeState{Status: StatusFailed, Reason: ReasonPartial, TopUpID: tu.ID, AmountCents: tu.AmountCents, Currency: "brl",
		PaymentRef: "np:" + tu.ID, Method: MethodCrypto, PaidAt: &now, PayExpected: expected, PayReceived: received}
}

// finishedFor: o pagamento da recarga completou (finished).
func finishedFor(tu TopUp) ChargeState {
	st := partialFor(tu, "10", "10")
	st.Status, st.Reason = StatusPaid, ""
	return st
}

// ledgerOf: a soma e a quantidade dos lançamentos da recarga.
func ledgerOf(t *testing.T, db *pgxpool.Pool, tu TopUp) (sum, n int) {
	t.Helper()
	err := db.QueryRow(context.Background(), `SELECT COALESCE(SUM(valor_centavos), 0), COUNT(*) FROM creditos_lancamentos WHERE recarga_id = $1`,
		tu.ID).Scan(&sum, &n)
	if err != nil {
		t.Fatal(err)
	}
	return sum, n
}

// wantLedger confere o razão, o saldo de quem recebe e a recarga gravada; o
// razão da recarga nunca passa do valor dela.
func wantLedger(t *testing.T, db *pgxpool.Pool, repo *Repository, tu TopUp, userID string, sum, n int, status Status, credited int) {
	t.Helper()
	ctx := context.Background()
	gotSum, gotN := ledgerOf(t, db, tu)
	bal, _ := repo.Balance(ctx, userID)
	got, _ := repo.TopUp(ctx, tu.ID)
	if gotSum > tu.AmountCents {
		t.Fatalf("o razão da recarga (%d) passou do valor (%d)", gotSum, tu.AmountCents)
	}
	if gotSum != sum || gotN != n || bal != int64(sum) || got.Status != status || got.CreditedCents != credited {
		t.Fatalf("razão %d em %d lançamentos, saldo %d, status %s, creditado %d; quer %d em %d, %s, %d",
			gotSum, gotN, bal, got.Status, got.CreditedCents, sum, n, status, credited)
	}
}

func TestPagamentoParcialDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	crypto := newFakeProvider()
	svc := NewService(repo, &fakePublisher{}, map[string]Provider{ProviderNowPayments: noCancel{crypto}}, Options{})
	deliver := func(t *testing.T, tu TopUp, st ChargeState) {
		t.Helper()
		crypto.set(tu.ProviderRef, st)
		if err := svc.SyncByProviderRef(ctx, ProviderNowPayments, tu.ProviderRef); err != nil {
			t.Fatal(err)
		}
	}

	t.Run("parcial entregue duas vezes credita o proporcional uma vez", func(t *testing.T) {
		me := newDBUser(t, db)
		tu := chargedTopUp(t, db, repo, me, ProviderNowPayments)
		deliver(t, tu, partialFor(tu, "10", "7"))
		deliver(t, tu, partialFor(tu, "10", "7"))
		wantLedger(t, db, repo, tu, me, 700, 1, StatusPaid, 700)
		if got, _ := repo.TopUp(ctx, tu.ID); got.Reason != ReasonPartial || got.PaidAt == nil || got.PaymentRef != "np:"+tu.ID {
			t.Fatalf("recarga = %+v", got)
		}
	})

	t.Run("parcial e depois pago: só a diferença, uma vez, e o parcial atrasado não credita", func(t *testing.T) {
		me := newDBUser(t, db)
		tu := chargedTopUp(t, db, repo, me, ProviderNowPayments)
		deliver(t, tu, partialFor(tu, "10", "7"))
		deliver(t, tu, finishedFor(tu))
		deliver(t, tu, finishedFor(tu))
		deliver(t, tu, partialFor(tu, "10", "7"))
		wantLedger(t, db, repo, tu, me, 1000, 2, StatusPaid, 1000)
		have, _ := repo.EntryKeys(ctx, tu.ID)
		if !have["recarga:"+tu.ID] || !have["recarga_complemento:"+tu.ID] {
			t.Fatalf("chaves = %v", have)
		}
	})

	t.Run("pago e depois parcial atrasado não credita", func(t *testing.T) {
		me := newDBUser(t, db)
		tu := chargedTopUp(t, db, repo, me, ProviderNowPayments)
		deliver(t, tu, finishedFor(tu))
		deliver(t, tu, partialFor(tu, "10", "7"))
		wantLedger(t, db, repo, tu, me, 1000, 1, StatusPaid, 1000)
	})

	t.Run("abaixo de 1 centavo ou sem o recebido fica falha, sem crédito", func(t *testing.T) {
		me := newDBUser(t, db)
		for _, received := range []string{"0.0000001", "", "0", "abc"} {
			tu := chargedTopUp(t, db, repo, me, ProviderNowPayments)
			deliver(t, tu, partialFor(tu, "10", received))
			wantLedger(t, db, repo, tu, me, 0, 0, StatusFailed, 0)
			if got, _ := repo.TopUp(ctx, tu.ID); got.Reason != ReasonPartial {
				t.Fatalf("%q: motivo = %q", received, got.Reason)
			}
		}
	})

	t.Run("estorno da parcial tira o que entrou", func(t *testing.T) {
		me := newDBUser(t, db)
		tu := chargedTopUp(t, db, repo, me, ProviderNowPayments)
		deliver(t, tu, partialFor(tu, "10", "7"))
		refunded := finishedFor(tu)
		refunded.Refunds = []Refund{{Ref: "np:" + tu.ID, Cents: 1000, State: RefundDone}}
		deliver(t, tu, refunded)
		deliver(t, tu, refunded)
		wantLedger(t, db, repo, tu, me, 0, 2, StatusRefunded, 700)
		if got, _ := repo.TopUp(ctx, tu.ID); got.RefundedCents != 700 {
			t.Fatalf("estornado = %d", got.RefundedCents)
		}
	})

	t.Run("presente parcial: o proporcional e a diferença vão para quem ganhou", func(t *testing.T) {
		payer, friend := newDBUser(t, db), newDBUser(t, db)
		tu := newDBTopUpWith(t, db, repo, TopUp{UserID: payer, BeneficiaryID: friend, Gift: true, Provider: ProviderNowPayments})
		tu.ProviderRef = "ref_" + tu.ID
		if err := repo.SetCharge(ctx, tu.ID, Charge{Ref: tu.ProviderRef, ExpiresAt: tu.ExpiresAt}); err != nil {
			t.Fatal(err)
		}
		deliver(t, tu, partialFor(tu, "10", "7"))
		wantLedger(t, db, repo, tu, friend, 700, 1, StatusPaid, 700)
		deliver(t, tu, finishedFor(tu))
		wantLedger(t, db, repo, tu, friend, 1000, 2, StatusPaid, 1000)
		if bal, _ := repo.Balance(ctx, payer); bal != 0 {
			t.Fatalf("saldo de quem pagou = %d", bal)
		}
	})
}

// Dois processos conferindo a mesma recarga ao mesmo tempo, um vendo o
// parcial e o outro o pagamento completo (o estado mudou no meio): no fim,
// o valor cheio, nunca mais que ele.
func TestPagamentoParcialConcorrenteDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	partial, full := newFakeProvider(), newFakeProvider()
	a := NewService(repo, &fakePublisher{}, map[string]Provider{ProviderNowPayments: noCancel{partial}}, Options{})
	b := NewService(repo, &fakePublisher{}, map[string]Provider{ProviderNowPayments: noCancel{full}}, Options{})
	race := func(tu TopUp, syncs ...*Service) {
		var wg sync.WaitGroup
		for range 4 {
			for _, s := range syncs {
				wg.Go(func() { _ = s.SyncByProviderRef(ctx, ProviderNowPayments, tu.ProviderRef) })
			}
		}
		wg.Wait()
	}

	t.Run("parcial e completo ao mesmo tempo", func(t *testing.T) {
		for range 5 {
			me := newDBUser(t, db)
			tu := chargedTopUp(t, db, repo, me, ProviderNowPayments)
			partial.set(tu.ProviderRef, partialFor(tu, "10", "7"))
			full.set(tu.ProviderRef, finishedFor(tu))
			race(tu, a, b)
			sum, n := ledgerOf(t, db, tu)
			got, _ := repo.TopUp(ctx, tu.ID)
			bal, _ := repo.Balance(ctx, me)
			if sum != 1000 || n > 2 || bal != 1000 || got.CreditedCents != 1000 || got.Status != StatusPaid {
				t.Fatalf("razão %d em %d, saldo %d, creditado %d, status %s", sum, n, bal, got.CreditedCents, got.Status)
			}
		}
	})

	t.Run("o mesmo parcial em dois processos credita uma vez", func(t *testing.T) {
		other := NewService(repo, &fakePublisher{}, map[string]Provider{ProviderNowPayments: noCancel{partial}}, Options{})
		for range 5 {
			me := newDBUser(t, db)
			tu := chargedTopUp(t, db, repo, me, ProviderNowPayments)
			partial.set(tu.ProviderRef, partialFor(tu, "10", "7"))
			race(tu, a, other)
			wantLedger(t, db, repo, tu, me, 700, 1, StatusPaid, 700)
		}
	})
}

// O banco recusa crédito acima do valor da recarga (rede de segurança além
// das chaves únicas).
func TestCreditadoNuncaPassaDoValorDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	me := newDBUser(t, db)
	tu := chargedTopUp(t, db, repo, me, ProviderNowPayments)
	tu.Provider = ProviderNowPayments
	c, _ := Plan(tu, partialFor(tu, "10", "7"), map[string]bool{})
	if _, err := repo.Commit(ctx, tu.ID, StatusPending, c); err != nil {
		t.Fatal(err)
	}
	extra := Change{Entries: []Entry{{Kind: KindTopUp, Key: "recarga_complemento:" + tu.ID, AmountCents: 400, UserID: me}}}
	if _, err := repo.Commit(ctx, tu.ID, StatusPaid, extra); err == nil {
		t.Fatal("crédito acima do valor devia falhar")
	}
	wantLedger(t, db, repo, tu, me, 700, 1, StatusPaid, 700)
}
