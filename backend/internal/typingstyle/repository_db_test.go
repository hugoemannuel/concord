package typingstyle

import (
	"context"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func testUser(t *testing.T, db *pgxpool.Pool) string {
	t.Helper()
	id := uuid.NewString()
	name := "ts" + strings.ReplaceAll(id, "-", "")[:12]
	if _, err := db.Exec(context.Background(), `INSERT INTO users (id, username, display_name, email, password_hash)
		VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

// Num Postgres de verdade (TEST_DATABASE_URL, banco descartável já migrado).
func TestRepository(t *testing.T) {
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
	repo := NewRepository(db)
	ana, bia := testUser(t, db), testUser(t, db)

	if s, err := repo.Find(ctx, ana); err != nil || s != (Style{}) {
		t.Fatalf("sem linha: %+v, %v", s, err)
	}
	if changed, err := repo.ClearPhrase(ctx, ana); err != nil || changed {
		t.Fatalf("limpar sem linha: %v, %v", changed, err)
	}
	if st, err := repo.Load(ctx, ana); err != nil || st.Style != (Style{}) || len(st.BlockedBy) != 0 {
		t.Fatalf("Load sem linha: %+v, %v", st, err)
	}

	want := Style{Animation: "cafe", Text: "já vai"}
	for _, s := range []Style{{Animation: "onda", PhraseID: "textao"}, want} {
		if err := repo.Save(ctx, ana, s); err != nil {
			t.Fatal(err)
		}
		if got, err := repo.Find(ctx, ana); err != nil || got != s {
			t.Fatalf("Find = %+v, %v; quer %+v", got, err, s)
		}
	}
	if _, err := db.Exec(ctx, `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1, $2)`, bia, ana); err != nil {
		t.Fatal(err)
	}
	st, err := repo.Load(ctx, ana)
	if err != nil || st.Style != want || len(st.BlockedBy) != 1 || st.BlockedBy[0] != bia {
		t.Fatalf("Load = %+v, %v", st, err)
	}

	if changed, err := repo.ClearPhrase(ctx, ana); err != nil || !changed {
		t.Fatalf("limpar: %v, %v", changed, err)
	}
	if got, _ := repo.Find(ctx, ana); got != (Style{Animation: "cafe"}) {
		t.Fatalf("depois de limpar: %+v", got)
	}
	if changed, _ := repo.ClearPhrase(ctx, ana); changed {
		t.Fatal("limpar de novo não muda nada")
	}

	// Conta apagada leva a linha junto.
	if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, ana); err != nil {
		t.Fatal(err)
	}
	if got, err := repo.Find(ctx, ana); err != nil || got != (Style{}) {
		t.Fatalf("conta apagada: %+v, %v", got, err)
	}
}
