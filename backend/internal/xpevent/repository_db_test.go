package xpevent

import (
	"context"
	"os"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/database"
)

// Grava, lista o pendente, acha o último sorteado (o manual não conta) e o
// cancelado some dos pendentes.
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
	// Cleanups rodam ao contrário: a limpeza das linhas vem antes de fechar.
	t.Cleanup(db.Close)
	repo := NewRepository(db)
	// Um futuro distante, para não esbarrar em linhas de outros testes.
	base := time.Date(2200, 1, 3, 0, 0, 0, 0, time.UTC)
	t.Cleanup(func() { db.Exec(ctx, `DELETE FROM xp_events WHERE starts_at >= $1`, base) })

	drawn, err := repo.Insert(ctx, newEvent(KindMaratona, base, base.Add(24*time.Hour)))
	if err != nil || drawn.ID == 0 {
		t.Fatalf("insert = %+v, %v", drawn, err)
	}
	manual := newEvent(KindSurpresa, base.Add(48*time.Hour), base.Add(49*time.Hour))
	manual.Title = "Lançamento"
	manual.Percent = 300
	manual.Manual = true
	if manual, err = repo.Insert(ctx, manual); err != nil {
		t.Fatal(err)
	}

	last, err := repo.LatestNonCancelledDrawn(ctx)
	if err != nil || last == nil || last.ID != drawn.ID || last.Kind != KindMaratona || last.Percent != 200 {
		t.Fatalf("latest non cancelled = %+v, %v", last, err)
	}
	started, err := repo.LatestStartedDrawn(ctx, base.Add(time.Hour))
	if err != nil || started == nil || started.ID != drawn.ID {
		t.Fatalf("latest started = %+v, %v", started, err)
	}
	found, err := repo.FindByID(ctx, manual.ID)
	if err != nil || found == nil || found.ID != manual.ID || !found.Manual || found.Title != "Lançamento" || found.Percent != 300 {
		t.Fatalf("find by id = %+v, %v", found, err)
	}
	manual.Kind = KindHappyHour
	manual.Title = "Lançamento Editado"
	manual.Percent = 400
	manual.EndsAt = manual.StartsAt.Add(3 * time.Hour)
	updated, err := repo.Update(ctx, manual)
	if err != nil || updated.Kind != KindHappyHour || updated.Title != "Lançamento Editado" || updated.Percent != 400 || !updated.EndsAt.Equal(manual.EndsAt) {
		t.Fatalf("update = %+v, %v", updated, err)
	}
	pending, err := repo.Pending(ctx, base)
	if err != nil || len(pending) != 2 || !pending[1].Manual {
		t.Fatalf("pending = %+v, %v", pending, err)
	}
	if err := repo.Cancel(ctx, manual.ID); err != nil {
		t.Fatal(err)
	}
	if pending, _ = repo.Pending(ctx, base); len(pending) != 1 {
		t.Errorf("depois de cancelar = %+v", pending)
	}
	history, err := repo.History(ctx, base, 10)
	if err != nil || len(history) == 0 || history[0].ID != manual.ID || history[0].CancelledAt == nil {
		t.Errorf("history = %+v, %v", history, err)
	}
	if _, err := repo.Update(ctx, manual); err != ErrNotFound {
		t.Errorf("update cancelado = %v, quero ErrNotFound", err)
	}
}
