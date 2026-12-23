package festa

import (
	"context"
	"os"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// Vários aparelhos ao mesmo tempo: um só é o primeiro. A conta excluída leva
// os vistos junto.
func TestRepositoryDB(t *testing.T) {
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
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	me := uuid.NewString()
	if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2, $2, $3, 'x')`,
		me, "festa-"+me[:8], me+"@teste.local"); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Exec(ctx, `DELETE FROM users WHERE id = $1`, me) })

	repo := NewRepository(db)
	var firsts atomic.Int32
	var wg sync.WaitGroup
	for range 8 {
		wg.Go(func() {
			first, err := repo.MarkSeen(ctx, me, "natal-2026", time.Now())
			if err != nil {
				t.Errorf("mark: %v", err)
			}
			if first {
				firsts.Add(1)
			}
		})
	}
	wg.Wait()
	if firsts.Load() != 1 {
		t.Fatalf("primeiros = %d, quer 1", firsts.Load())
	}
	seen, err := repo.Seen(ctx, me, []string{"natal-2026", "ano-novo-2027"})
	if err != nil || !seen["natal-2026"] || seen["ano-novo-2027"] {
		t.Fatalf("vistas = %v, %v", seen, err)
	}
	if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, me); err != nil {
		t.Fatal(err)
	}
	if seen, _ = repo.Seen(ctx, me, []string{"natal-2026"}); seen["natal-2026"] {
		t.Fatal("o visto ficou depois da conta excluída")
	}
}
