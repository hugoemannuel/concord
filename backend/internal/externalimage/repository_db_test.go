package externalimage

import (
	"context"
	"crypto/sha256"
	"os"
	"slices"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// Num Postgres de verdade (TEST_DATABASE_URL): o reuso e o que a faxina tira.
func TestDBRepository(t *testing.T) {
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
	ctx := context.Background()
	repo := NewRepository(db)
	hash := sha256.Sum256([]byte(uuid.NewString()))
	old, recent := uuid.NewString(), uuid.NewString()
	owner := uuid.NewString()
	t.Cleanup(func() { db.Exec(ctx, `DELETE FROM external_images WHERE source_hash = $1`, hash[:]) })
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	must(repo.Add(ctx, old, owner, hash[:], 10))
	_, err = db.Exec(ctx, `UPDATE external_images SET fetched_at = '2000-01-01', used_at = '2000-01-01' WHERE id = $1`, old)
	must(err)
	since := time.Now().Add(-time.Hour)
	if id, err := repo.Reuse(ctx, hash[:], since); id != "" || err != nil {
		t.Errorf("reusou a vencida: %q, %v", id, err)
	}
	must(repo.Add(ctx, recent, owner, hash[:], 5))
	if id, err := repo.Reuse(ctx, hash[:], since); id != recent || err != nil {
		t.Errorf("reuso = %q, %v", id, err)
	}
	if total, err := repo.TotalBytes(ctx); total < 15 || err != nil {
		t.Errorf("total = %d, %v", total, err)
	}
	if known, err := repo.Known(ctx, []string{old, uuid.NewString()}); len(known) != 1 || !known[old] || err != nil {
		t.Errorf("conhecidas = %v, %v", known, err)
	}
	if total, err := repo.OwnerBytes(ctx, owner); total != 15 || err != nil {
		t.Errorf("do dono = %d, %v", total, err)
	}
	// Acima da cota saem as mais antigas do próprio dono; dentro dela, nada.
	later := time.Now().Add(time.Minute)
	if ids, err := repo.DropOverQuota(ctx, later, 15); slices.Contains(ids, old) || err != nil {
		t.Errorf("dentro da cota, tirou %v, %v", ids, err)
	}
	before := time.Date(2000, 1, 2, 0, 0, 0, 0, time.UTC)
	if ids, err := repo.DropOldest(ctx, before, 0); slices.Contains(ids, old) || err != nil {
		t.Errorf("sem excesso, tirou %v, %v", ids, err)
	}
	if ids, err := repo.DropOldest(ctx, before, 1); !slices.Contains(ids, old) || slices.Contains(ids, recent) || err != nil {
		t.Errorf("mais antigas = %v, %v", ids, err)
	}
	must(repo.Add(ctx, old, owner, hash[:], 10))
	_, err = db.Exec(ctx, `UPDATE external_images SET used_at = '2000-01-01' WHERE id = $1`, old)
	must(err)
	if ids, err := repo.DropOverQuota(ctx, later, 9); !slices.Contains(ids, old) || slices.Contains(ids, recent) || err != nil {
		t.Errorf("acima da cota = %v, %v", ids, err)
	}
	if ids, err := repo.DropUnused(ctx, time.Now().Add(time.Minute), 100000); !slices.Contains(ids, recent) || err != nil {
		t.Errorf("sem uso = %v, %v", ids, err)
	}
}
