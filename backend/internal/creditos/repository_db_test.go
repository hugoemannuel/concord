package creditos

import (
	"context"
	"errors"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Recargas, razão e saldo num Postgres de verdade (TEST_DATABASE_URL, banco
// descartável).
func openDB(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	return db
}

func newDBUser(t *testing.T, db *pgxpool.Pool) string {
	t.Helper()
	ctx := context.Background()
	id := uuid.NewString()
	name := "t" + strings.ReplaceAll(id, "-", "")[:12]
	if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Exec(ctx, `DELETE FROM users WHERE id = $1`, id) })
	return id
}

// newDBTopUp grava uma recarga pendente de 1000 e a apaga no fim (o razão
// é só inserção no código; o teste limpa o que criou).
func newDBTopUp(t *testing.T, db *pgxpool.Pool, repo *Repository, userID string, created time.Time) TopUp {
	t.Helper()
	ctx := context.Background()
	tu := TopUp{ID: uuid.NewString(), UserID: userID, Provider: ProviderStripe, AmountCents: 1000, ExpiresAt: created.Add(30 * time.Minute), CreatedAt: created}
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

func cleanupKeys(t *testing.T, db *pgxpool.Pool, userID string) {
	t.Cleanup(func() {
		db.Exec(context.Background(), `DELETE FROM creditos_lancamentos WHERE user_id = $1 AND recarga_id IS NULL`, userID)
	})
}

func paidChange(tu TopUp) Change {
	c, _ := Plan(tu, ChargeState{Status: StatusPaid, PaymentRef: "pi_" + tu.ID, Method: "pix", PaidAt: &paidAt}, map[string]bool{})
	return c
}

func TestRepositoryDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	now := time.Now().UTC().Truncate(time.Millisecond)

	t.Run("cria, grava a cobrança e lê", func(t *testing.T) {
		me := newDBUser(t, db)
		tu := newDBTopUp(t, db, repo, me, now)
		exp := now.Add(31 * time.Minute)
		pay := &PayInfo{Amount: "11.12345678", Currency: "usdtbsc", Address: "0xabc", Network: "bsc"}
		if err := repo.SetCharge(ctx, tu.ID, "cs_"+tu.ID, "https://pagar/x", pay, exp); err != nil {
			t.Fatal(err)
		}
		got, err := repo.TopUp(ctx, tu.ID)
		if err != nil {
			t.Fatal(err)
		}
		if got.UserID != me || got.Status != StatusPending || got.ProviderRef != "cs_"+tu.ID || got.URL != "https://pagar/x" || !got.ExpiresAt.Equal(exp) || got.Pay == nil || *got.Pay != *pay {
			t.Fatalf("lido = %+v", got)
		}
		if byRef, err := repo.TopUpByProviderRef(ctx, ProviderStripe, "cs_"+tu.ID); err != nil || byRef.ID != tu.ID {
			t.Fatalf("por ref = %+v, %v", byRef, err)
		}
		if _, err := repo.TopUpByProviderRef(ctx, ProviderNowPayments, "cs_"+tu.ID); !errors.Is(err, ErrNotFound) {
			t.Fatalf("outro provedor: %v", err)
		}
		other := newDBTopUp(t, db, repo, me, now)
		if err := repo.SetCharge(ctx, other.ID, "cs_"+tu.ID, "", nil, exp); err == nil {
			t.Fatal("ref repetida devia falhar")
		}
		if _, err := repo.TopUp(ctx, "nao-e-uuid"); !errors.Is(err, ErrNotFound) {
			t.Fatalf("id inválido: %v", err)
		}
		if _, err := repo.TopUp(ctx, uuid.NewString()); !errors.Is(err, ErrNotFound) {
			t.Fatalf("id inexistente: %v", err)
		}
		if n, err := repo.CountPending(ctx, me); err != nil || n != 2 {
			t.Fatalf("pendentes = %d, %v", n, err)
		}
		if list, err := repo.PendingOf(ctx, me); err != nil || len(list) != 2 {
			t.Fatalf("PendingOf = %+v, %v", list, err)
		}
		if err := repo.Touch(ctx, tu.ID, now); err != nil {
			t.Fatal(err)
		}
		if got, _ := repo.TopUp(ctx, tu.ID); got.CheckedAt == nil || !got.CheckedAt.Equal(now) {
			t.Fatalf("conferido_em = %v", got.CheckedAt)
		}
	})

	t.Run("commit credita uma vez", func(t *testing.T) {
		me := newDBUser(t, db)
		tu := newDBTopUp(t, db, repo, me, now)
		c := paidChange(tu)
		res, err := repo.Commit(ctx, tu.ID, StatusPending, c)
		if err != nil || !res.StatusChanged || res.Status != StatusPaid || len(res.Inserted) != 1 || res.Balance != 1000 || res.UserID != me {
			t.Fatalf("commit = %+v, %v", res, err)
		}
		again, err := repo.Commit(ctx, tu.ID, StatusPaid, c)
		if err != nil || again.StatusChanged || len(again.Inserted) != 0 || again.Balance != 1000 {
			t.Fatalf("de novo = %+v, %v", again, err)
		}
		if _, err := repo.Commit(ctx, tu.ID, StatusPending, c); !errors.Is(err, ErrStale) {
			t.Fatalf("from errado: %v", err)
		}
		got, _ := repo.TopUp(ctx, tu.ID)
		if got.PaymentRef != "pi_"+tu.ID || got.Method != "pix" || got.PaidAt == nil {
			t.Fatalf("pagamento = %+v", got)
		}
		if byPay, err := repo.TopUpByPaymentRef(ctx, "pi_"+tu.ID); err != nil || byPay.ID != tu.ID {
			t.Fatalf("por pagamento = %+v, %v", byPay, err)
		}
		if keys, err := repo.EntryKeys(ctx, tu.ID); err != nil || !keys["recarga:"+tu.ID] || len(keys) != 1 {
			t.Fatalf("chaves = %v, %v", keys, err)
		}
	})

	t.Run("vinte confirmações ao mesmo tempo creditam uma vez", func(t *testing.T) {
		me := newDBUser(t, db)
		tu := newDBTopUp(t, db, repo, me, now)
		c := paidChange(tu)
		var wg sync.WaitGroup
		var mu sync.Mutex
		changed, stale := 0, 0
		for range 20 {
			wg.Go(func() {
				res, err := repo.Commit(ctx, tu.ID, StatusPending, c)
				mu.Lock()
				defer mu.Unlock()
				switch {
				case errors.Is(err, ErrStale):
					stale++
				case err != nil:
					t.Error(err)
				case res.StatusChanged:
					changed++
				}
			})
		}
		wg.Wait()
		if bal, _ := repo.Balance(ctx, me); changed != 1 || stale != 19 || bal != 1000 {
			t.Fatalf("mudou %d, stale %d, saldo %d", changed, stale, bal)
		}
	})

	t.Run("estorno tira e o saldo pode ficar negativo", func(t *testing.T) {
		me := newDBUser(t, db)
		cleanupKeys(t, db, me)
		tu := newDBTopUp(t, db, repo, me, now)
		if _, err := repo.Commit(ctx, tu.ID, StatusPending, paidChange(tu)); err != nil {
			t.Fatal(err)
		}
		paid, _ := repo.TopUp(ctx, tu.ID)
		have, _ := repo.EntryKeys(ctx, tu.ID)
		c, _ := Plan(paid, ChargeState{Status: StatusPaid, Refunds: []Refund{{Ref: "re_" + tu.ID, Cents: 400, State: RefundDone}}}, have)
		res, err := repo.Commit(ctx, tu.ID, StatusPaid, c)
		if err != nil || res.Balance != 600 || res.StatusChanged {
			t.Fatalf("estorno = %+v, %v", res, err)
		}
		if got, _ := repo.TopUp(ctx, tu.ID); got.RefundedCents != 400 {
			t.Fatalf("estornado = %d", got.RefundedCents)
		}
		if bal, err := repo.Debit(ctx, me, 600, "gasto:"+tu.ID, "teste"); err != nil || bal != 0 {
			t.Fatalf("debit = %d, %v", bal, err)
		}
		have, _ = repo.EntryKeys(ctx, tu.ID)
		c, _ = Plan(paid, ChargeState{Status: StatusPaid, Refunds: []Refund{{Ref: "re_" + tu.ID, Cents: 400, State: RefundDone}, {Ref: "re2_" + tu.ID, Cents: 600, State: RefundDone}}}, have)
		res, err = repo.Commit(ctx, tu.ID, StatusPaid, c)
		if err != nil || res.Balance != -600 || res.Status != StatusRefunded {
			t.Fatalf("estorno depois do gasto = %+v, %v", res, err)
		}
	})

	t.Run("conta excluída: lançamento entra sem saldo", func(t *testing.T) {
		me := newDBUser(t, db)
		tu := newDBTopUp(t, db, repo, me, now)
		if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, me); err != nil {
			t.Fatal(err)
		}
		got, err := repo.TopUp(ctx, tu.ID)
		if err != nil || got.UserID != "" {
			t.Fatalf("recarga sem dono = %+v, %v", got, err)
		}
		res, err := repo.Commit(ctx, tu.ID, StatusPending, paidChange(got))
		if err != nil || res.UserID != "" || len(res.Inserted) != 1 || res.Balance != 0 {
			t.Fatalf("commit sem dono = %+v, %v", res, err)
		}
		var nulls int
		db.QueryRow(ctx, `SELECT COUNT(*) FROM creditos_lancamentos WHERE recarga_id = $1 AND user_id IS NULL`, tu.ID).Scan(&nulls)
		if nulls != 1 {
			t.Fatalf("lançamentos sem dono = %d", nulls)
		}
	})

	t.Run("debit", func(t *testing.T) {
		me := newDBUser(t, db)
		cleanupKeys(t, db, me)
		if _, err := repo.Debit(ctx, me, 100, "gasto:x"+me, "teste"); !errors.Is(err, ErrInsufficient) {
			t.Fatalf("sem saldo: %v", err)
		}
		if _, err := repo.Debit(ctx, me, 0, "gasto:y"+me, "teste"); !errors.Is(err, ErrInvalidAmount) {
			t.Fatalf("zero: %v", err)
		}
		tu := newDBTopUp(t, db, repo, me, now)
		if _, err := repo.Commit(ctx, tu.ID, StatusPending, paidChange(tu)); err != nil {
			t.Fatal(err)
		}
		var wg sync.WaitGroup
		errs := make(chan error, 2)
		for i := range 2 {
			wg.Go(func() {
				_, err := repo.Debit(ctx, me, 700, "gasto:corrida"+string(rune('a'+i))+me, "teste")
				errs <- err
			})
		}
		wg.Wait()
		close(errs)
		ok, insufficient := 0, 0
		for err := range errs {
			switch {
			case err == nil:
				ok++
			case errors.Is(err, ErrInsufficient):
				insufficient++
			default:
				t.Fatal(err)
			}
		}
		if ok != 1 || insufficient != 1 {
			t.Fatalf("passaram %d, barrados %d", ok, insufficient)
		}
		if bal, err := repo.Debit(ctx, me, 100, "gasto:mesma"+me, "teste"); err != nil || bal != 200 {
			t.Fatalf("debit = %d, %v", bal, err)
		}
		if bal, err := repo.Debit(ctx, me, 100, "gasto:mesma"+me, "teste"); err != nil || bal != 200 {
			t.Fatalf("mesma chave = %d, %v", bal, err)
		}
	})

	t.Run("extrato paginado", func(t *testing.T) {
		me := newDBUser(t, db)
		cleanupKeys(t, db, me)
		tu := newDBTopUp(t, db, repo, me, now)
		if _, err := repo.Commit(ctx, tu.ID, StatusPending, paidChange(tu)); err != nil {
			t.Fatal(err)
		}
		for _, k := range []string{"a", "b", "c"} {
			if _, err := repo.Debit(ctx, me, 100, "gasto:"+k+me, "gasto "+k); err != nil {
				t.Fatal(err)
			}
		}
		first, err := repo.Entries(ctx, me, 0, 2)
		if err != nil || len(first) != 2 || first[0].Description != "gasto c" || first[0].Kind != KindSpend || first[0].AmountCents != -100 {
			t.Fatalf("primeira página = %+v, %v", first, err)
		}
		rest, err := repo.Entries(ctx, me, first[1].ID, 10)
		if err != nil || len(rest) != 2 || rest[1].Kind != KindTopUp || rest[1].Method != "pix" || rest[1].AmountCents != 1000 {
			t.Fatalf("segunda página = %+v, %v", rest, err)
		}
	})

	t.Run("vencidas dentro da janela", func(t *testing.T) {
		me := newDBUser(t, db)
		base := now.AddDate(50, 0, 0)
		old := newDBTopUp(t, db, repo, me, base.Add(-3*time.Hour))
		a := newDBTopUp(t, db, repo, me, base.Add(-90*time.Minute))
		b := newDBTopUp(t, db, repo, me, base.Add(-60*time.Minute))
		newDBTopUp(t, db, repo, me, base.Add(-60*time.Minute+time.Second)) // terceira vencida, cortada pelo limite
		newDBTopUp(t, db, repo, me, base.Add(-10*time.Minute))             // ainda no prazo
		due, err := repo.DuePending(ctx, base, 2*time.Hour, 2)
		if err != nil || len(due) != 2 || due[0].ID != a.ID || due[1].ID != b.ID {
			t.Fatalf("vencidas = %+v, %v (antiga %s)", due, err, old.ID)
		}
	})

	t.Run("conta", func(t *testing.T) {
		me := newDBUser(t, db)
		if acc, err := repo.Account(ctx, me); err != nil || acc.IsBot || acc.IsGuest || acc.EmailVerified {
			t.Fatalf("conta nova = %+v, %v", acc, err)
		}
		db.Exec(ctx, `UPDATE users SET is_bot = TRUE, is_guest = TRUE, email_verified_at = NOW() WHERE id = $1`, me)
		if acc, err := repo.Account(ctx, me); err != nil || !acc.IsBot || !acc.IsGuest || !acc.EmailVerified {
			t.Fatalf("conta marcada = %+v, %v", acc, err)
		}
		if _, err := repo.Account(ctx, uuid.NewString()); !errors.Is(err, ErrNotFound) {
			t.Fatalf("sem conta: %v", err)
		}
	})
}
