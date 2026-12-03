package palpite

import (
	"context"
	"os"
	"strings"
	"testing"
	"time"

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
		db.Exec(ctx, `DELETE FROM palpite_pontos_lancamentos WHERE user_id = $1`, id)
		db.Exec(ctx, `DELETE FROM users WHERE id = $1`, id)
	})
	return id
}

// setPoints põe o saldo da pessoa num valor (sem lançamento: só para teste).
func setPoints(t *testing.T, db *pgxpool.Pool, userID string, points int64) {
	t.Helper()
	if _, err := db.Exec(context.Background(), `
		INSERT INTO palpite_pontos_saldos (user_id, pontos) VALUES ($1, $2)
		ON CONFLICT (user_id) DO UPDATE SET pontos = EXCLUDED.pontos`, userID, points); err != nil {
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
		db.Exec(ctx, `DELETE FROM palpite_pontos_lancamentos WHERE palpite_id = $1`, p.ID)
		db.Exec(ctx, `DELETE FROM palpites WHERE id = $1`, p.ID)
	})
	return p
}

func balanceOf(t *testing.T, repo *Repository, userID string) int64 {
	t.Helper()
	b, _, err := repo.Points(context.Background(), userID, "2026-12-03")
	if err != nil {
		t.Fatal(err)
	}
	return b
}
