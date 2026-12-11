package rankprivacy

import (
	"context"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// Num Postgres de verdade (TEST_DATABASE_URL, banco descartável já migrado).
func TestRepositoryLigadaPorPadraoESetDevolveAnterior(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	ctx := context.Background()
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	id := uuid.NewString()
	name := "rp" + strings.ReplaceAll(id, "-", "")[:12]
	if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash)
		VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Exec(ctx, `DELETE FROM users WHERE id = $1`, id) })

	repo := NewRepository(db)
	if show, err := repo.ShowInRankings(ctx, id); err != nil || !show {
		t.Fatalf("padrão: show=%v err=%v", show, err)
	}
	before, err := repo.SetShowInRankings(ctx, id, false)
	if err != nil || !before {
		t.Fatalf("set: before=%v err=%v", before, err)
	}
	if show, _ := repo.ShowInRankings(ctx, id); show {
		t.Fatal("continuou ligada")
	}
}
