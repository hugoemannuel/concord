package creditos

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// newGiftTopUp grava uma recarga de presente pendente de 1000 (payer paga,
// to ganha) e a apaga no fim.
func newGiftTopUp(t *testing.T, db *pgxpool.Pool, repo *Repository, payer, to string) TopUp {
	t.Helper()
	return newGiftTopUpWith(t, db, repo, payer, to, "")
}

// newGiftTopUpWith: newGiftTopUp com a mensagem do presente.
func newGiftTopUpWith(t *testing.T, db *pgxpool.Pool, repo *Repository, payer, to, message string) TopUp {
	t.Helper()
	ctx := context.Background()
	now := time.Now().UTC()
	tu := TopUp{ID: uuid.NewString(), UserID: payer, BeneficiaryID: to, Gift: true, GiftMessage: message, Provider: ProviderStripe, AmountCents: 1000,
		ExpiresAt: now.Add(30 * time.Minute), CreatedAt: now}
	if err := repo.CreateTopUp(ctx, tu); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM creditos_lancamentos WHERE recarga_id = $1`, tu.ID)
		db.Exec(ctx, `DELETE FROM creditos_recargas WHERE id = $1`, tu.ID)
	})
	got, err := repo.TopUp(ctx, tu.ID)
	if err != nil {
		t.Fatal(err)
	}
	return got
}

func refundAll(t *testing.T, repo *Repository, tu TopUp) Committed {
	t.Helper()
	ctx := context.Background()
	paid, _ := repo.TopUp(ctx, tu.ID)
	have, _ := repo.EntryKeys(ctx, tu.ID)
	c, _ := Plan(paid, ChargeState{Status: StatusPaid, Refunds: []Refund{{Ref: "re_" + tu.ID, Cents: 1000, State: RefundDone}}}, have)
	res, err := repo.Commit(ctx, tu.ID, paid.Status, c)
	if err != nil {
		t.Fatal(err)
	}
	return res
}

func TestPresenteDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)

	t.Run("pago credita quem ganhou e o estorno tira dele", func(t *testing.T) {
		payer, to := newDBUser(t, db), newDBUser(t, db)
		cleanupKeys(t, db, to)
		tu := newGiftTopUp(t, db, repo, payer, to)
		if tu.UserID != payer || tu.BeneficiaryID != to || !tu.Gift {
			t.Fatalf("lida = %+v", tu)
		}
		res, err := repo.Commit(ctx, tu.ID, StatusPending, paidChange(tu))
		if err != nil || res.UserID != payer || res.CreditedTo != to || res.Balance != 1000 || !res.StatusChanged {
			t.Fatalf("commit = %+v, %v", res, err)
		}
		if balanceOf(t, repo, payer) != 0 || balanceOf(t, repo, to) != 1000 {
			t.Fatal("o crédito não foi para quem ganhou")
		}
		list, _ := repo.Entries(ctx, to, 0, 10)
		if len(list) != 1 || list[0].Kind != KindGift || list[0].Method != "pix" || list[0].Peer == nil || list[0].Peer.ID != payer {
			t.Fatalf("extrato de quem ganhou = %+v", list)
		}
		if mine, _ := repo.Entries(ctx, payer, 0, 10); len(mine) != 0 {
			t.Fatalf("extrato de quem pagou = %+v", mine)
		}
		if _, err := repo.Debit(ctx, to, 600, "gastou", "teste"); err != nil {
			t.Fatal(err)
		}
		if res := refundAll(t, repo, tu); res.CreditedTo != to || res.Balance != -600 || res.Status != StatusRefunded {
			t.Fatalf("estorno = %+v", res)
		}
		if balanceOf(t, repo, payer) != 0 {
			t.Fatal("o estorno tirou de quem pagou")
		}
	})

	t.Run("quem ganhou saiu antes do pagamento: vira recarga de quem pagou", func(t *testing.T) {
		payer, to := newDBUser(t, db), newDBUser(t, db)
		tu := newGiftTopUp(t, db, repo, payer, to)
		if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, to); err != nil {
			t.Fatal(err)
		}
		got, _ := repo.TopUp(ctx, tu.ID)
		if got.BeneficiaryID != "" || !got.Gift {
			t.Fatalf("recarga = %+v", got)
		}
		res, err := repo.Commit(ctx, tu.ID, StatusPending, paidChange(got))
		if err != nil || res.UserID != payer || res.CreditedTo != payer || len(res.Inserted) != 1 || res.Balance != 1000 {
			t.Fatalf("commit = %+v, %v", res, err)
		}
		list, _ := repo.Entries(ctx, payer, 0, 10)
		if len(list) != 1 || list[0].Kind != KindTopUp || list[0].Peer != nil || balanceOf(t, repo, payer) != 1000 {
			t.Fatalf("extrato de quem pagou = %+v", list)
		}
		if after, _ := repo.TopUp(ctx, tu.ID); after.Gift {
			t.Fatalf("seguiu como presente: %+v", after)
		}
		// O estorno depois segue quem pagou.
		if res := refundAll(t, repo, tu); res.CreditedTo != payer || res.Balance != 0 || res.Status != StatusRefunded {
			t.Fatalf("estorno = %+v", res)
		}
	})

	// O Plan feito antes de a conta sair (presente para quem ganhou) também
	// vira recarga de quem pagou no Commit.
	t.Run("quem ganhou saiu entre o plano e o commit", func(t *testing.T) {
		payer, to := newDBUser(t, db), newDBUser(t, db)
		tu := newGiftTopUp(t, db, repo, payer, to)
		change := paidChange(tu)
		if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, to); err != nil {
			t.Fatal(err)
		}
		res, err := repo.Commit(ctx, tu.ID, StatusPending, change)
		if err != nil || res.CreditedTo != payer || res.Balance != 1000 {
			t.Fatalf("commit = %+v, %v", res, err)
		}
		list, _ := repo.Entries(ctx, payer, 0, 10)
		if len(list) != 1 || list[0].Kind != KindTopUp || list[0].Peer != nil {
			t.Fatalf("extrato de quem pagou = %+v", list)
		}
	})

	t.Run("quem ganhou saiu depois do crédito: o estorno não tira de quem pagou", func(t *testing.T) {
		payer, to := newDBUser(t, db), newDBUser(t, db)
		cleanupKeys(t, db, to)
		tu := newGiftTopUp(t, db, repo, payer, to)
		if _, err := repo.Commit(ctx, tu.ID, StatusPending, paidChange(tu)); err != nil {
			t.Fatal(err)
		}
		if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, to); err != nil {
			t.Fatal(err)
		}
		if res := refundAll(t, repo, tu); res.CreditedTo != "" || balanceOf(t, repo, payer) != 0 {
			t.Fatalf("estorno = %+v", res)
		}
	})

	t.Run("quem pagou saiu: o extrato de quem ganhou fica, sem contraparte", func(t *testing.T) {
		payer, to := newDBUser(t, db), newDBUser(t, db)
		cleanupKeys(t, db, to)
		tu := newGiftTopUp(t, db, repo, payer, to)
		if _, err := repo.Commit(ctx, tu.ID, StatusPending, paidChange(tu)); err != nil {
			t.Fatal(err)
		}
		if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, payer); err != nil {
			t.Fatal(err)
		}
		list, _ := repo.Entries(ctx, to, 0, 10)
		if len(list) != 1 || list[0].Kind != KindGift || list[0].Peer != nil || balanceOf(t, repo, to) != 1000 {
			t.Fatalf("extrato = %+v", list)
		}
		// O estorno depois ainda segue quem ganhou.
		if res := refundAll(t, repo, tu); res.CreditedTo != to || res.Balance != 0 {
			t.Fatalf("estorno = %+v", res)
		}
	})
}
