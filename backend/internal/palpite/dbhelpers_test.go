package palpite

import (
	"context"
	"os"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/creditos"
	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Palpites e pontos num Postgres de verdade (TEST_DATABASE_URL, banco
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

// newRepo: o Repository com a carteira de verdade (o razão único dos
// créditos).
func newRepo(db *pgxpool.Pool) *Repository { return NewRepository(db, creditos.NewWallet(db)) }

// newDBUser cria uma conta real (e-mail confirmado) e apaga no fim, com os
// lançamentos dela.
func newDBUser(t *testing.T, db *pgxpool.Pool) string {
	t.Helper()
	ctx := context.Background()
	id := uuid.NewString()
	name := "t" + strings.ReplaceAll(id, "-", "")[:12]
	if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash, email_verified_at) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x', NOW())`, id, name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM creditos_lancamentos WHERE user_id = $1 AND recarga_id IS NULL`, id)
		db.Exec(ctx, `DELETE FROM users WHERE id = $1`, id)
	})
	return id
}

// setPoints põe o saldo da pessoa em points pontos com um ajuste no razão
// (o razão continua batendo com o saldo).
func setPoints(t *testing.T, db *pgxpool.Pool, userID string, points int64) {
	t.Helper()
	ctx := context.Background()
	var cur int64
	db.QueryRow(ctx, `SELECT COALESCE((SELECT saldo_centavos FROM creditos_saldos WHERE user_id = $1), 0)`, userID).Scan(&cur)
	delta := points*CentsPerPoint - cur
	if delta == 0 {
		return
	}
	if _, err := db.Exec(ctx, `
		WITH l AS (INSERT INTO creditos_lancamentos (user_id, tipo, valor_centavos, chave) VALUES ($1, 'ajuste', $2, 'ajuste:teste:' || gen_random_uuid()::text) RETURNING user_id, valor_centavos)
		INSERT INTO creditos_saldos (user_id, saldo_centavos) SELECT user_id, valor_centavos FROM l
		ON CONFLICT (user_id) DO UPDATE SET saldo_centavos = creditos_saldos.saldo_centavos + EXCLUDED.saldo_centavos`, userID, delta); err != nil {
		t.Fatal(err)
	}
}

// newDBPalpite grava um palpite aberto (manual, janela de 3 min) e apaga no fim.
func newDBPalpite(t *testing.T, db *pgxpool.Pool, repo *Repository, sharer, opener string, now time.Time) Palpite {
	t.Helper()
	p := Palpite{
		ID: uuid.NewString(), CallID: uuid.NewString(), SharerID: sharer, OpenerID: opener,
		Question: "Ganha?", OptionA: "Ganha", OptionB: "Perde", Mode: ModeManual,
		Status: StatusOpen, ClosesAt: now.Add(3 * time.Minute), CreatedAt: now,
	}
	if err := repo.Create(context.Background(), p); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		ctx := context.Background()
		db.Exec(ctx, `DELETE FROM palpites WHERE id = $1`, p.ID)
	})
	return p
}

// balanceOf: o saldo da pessoa em pontos (os testes usam pontos inteiros).
func balanceOf(t *testing.T, repo *Repository, userID string) int64 {
	t.Helper()
	return balanceCents(t, repo, userID) / CentsPerPoint
}

// balanceCents: o saldo exato, em centavos, conferido contra o razão.
func balanceCents(t *testing.T, repo *Repository, userID string) int64 {
	t.Helper()
	b, err := repo.Balance(context.Background(), userID)
	if err != nil {
		t.Fatal(err)
	}
	var sum int64
	repo.db.QueryRow(context.Background(), `SELECT COALESCE(SUM(valor_centavos), 0)::bigint FROM creditos_lancamentos WHERE user_id = $1`, userID).Scan(&sum)
	if sum != b {
		t.Fatalf("saldo de %s = %d, razão = %d", userID, b, sum)
	}
	return b
}

// stakeExcess põe pts no lado e, com excess, grava a escolha do excesso (que
// não vem mais no palpite: nasce aceitando e só muda no SetExcess).
func stakeExcess(t *testing.T, repo *Repository, palpiteID, user, opt string, pts int, excess string, now time.Time) {
	t.Helper()
	ctx := context.Background()
	if _, err := repo.Stake(ctx, palpiteID, user, StakeInput{Option: opt, Points: pts}, now); err != nil {
		t.Fatalf("stake %d de %s: %v", pts, user, err)
	}
	if excess == "" {
		return
	}
	if err := repo.SetExcess(ctx, palpiteID, user, excess == ExcessKeep, now); err != nil {
		t.Fatalf("escolha de %s: %v", user, err)
	}
}
