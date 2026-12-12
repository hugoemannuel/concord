package aviso

import (
	"context"
	"errors"
	"os"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// No ar só o que não venceu nem foi encerrado; o histórico guarda todos e a
// conta do autor excluída não leva o aviso junto.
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
	repo := NewRepository(db)
	author := uuid.NewString()
	if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2, $2, $3, 'x')`,
		author, "aviso-"+author[:8], author+"@teste.local"); err != nil {
		t.Fatal(err)
	}
	// Um futuro distante, para não esbarrar em linhas de outros testes.
	base := time.Date(2200, 1, 3, 0, 0, 0, 0, time.UTC)
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM avisos WHERE criado_em >= $1`, base)
		db.Exec(ctx, `DELETE FROM users WHERE id = $1`, author)
	})

	image := uuid.NewString()
	first := Input{Title: "um", Text: "t", ButtonLabel: "Ver", ButtonTarget: "app:ranking", Days: 1}.announcement(base)
	second := Input{Title: "dois", Text: "t", Days: 5}.announcement(base.Add(time.Hour))
	if err := repo.Insert(ctx, first, image, author); err != nil {
		t.Fatal(err)
	}
	if err := repo.Insert(ctx, second, "", author); err != nil {
		t.Fatal(err)
	}

	list, err := repo.Active(ctx, base.Add(2*time.Hour))
	if err != nil || len(list) != 2 || list[0].ID != first.ID || list[0].ImageURL != imagePath+image || list[0].ButtonTarget != "app:ranking" || list[1].ImageURL != "" {
		t.Fatalf("no ar = %+v, %v", list, err)
	}
	if list, _ = repo.Active(ctx, base.AddDate(0, 0, 2)); len(list) != 1 || list[0].ID != second.ID {
		t.Errorf("depois de o primeiro vencer = %+v", list)
	}

	if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, author); err != nil {
		t.Fatal(err)
	}
	if err := repo.End(ctx, second.ID, base.AddDate(0, 0, 2)); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{second.ID, first.ID, uuid.NewString()} {
		if err := repo.End(ctx, id, base.AddDate(0, 0, 2)); !errors.Is(err, ErrNotFound) {
			t.Errorf("encerrar de novo, vencido ou inexistente = %v", err)
		}
	}
	if list, _ = repo.Active(ctx, base.AddDate(0, 0, 2)); len(list) != 0 {
		t.Errorf("depois de encerrar = %+v", list)
	}
	recent, err := repo.Recent(ctx, 2)
	if err != nil || len(recent) != 2 || recent[0].ID != second.ID || recent[0].EndedAt == nil || recent[1].EndedAt != nil {
		t.Errorf("histórico = %+v, %v", recent, err)
	}
}
