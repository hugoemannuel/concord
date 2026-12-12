package gamesuggestion

import (
	"context"
	"os"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// Lista do mais novo ao mais antigo, com quem sugeriu; a conta excluída leva
// as sugestões dela junto.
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
	username := "jogo-" + author[:8]
	if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2, 'Ana', $3, 'x')`,
		author, username, author+"@teste.local"); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Exec(ctx, `DELETE FROM users WHERE id = $1`, author) })

	// Um futuro distante, para ficar no topo da lista mesmo com linhas de outros testes.
	base := time.Date(2200, 1, 3, 0, 0, 0, 0, time.UTC)
	first := Suggestion{ID: uuid.NewString(), Game: "Valheim", UserID: author, CreatedAt: base}
	second := Suggestion{ID: uuid.NewString(), Game: "Terraria 2", UserID: author, CreatedAt: base.Add(time.Hour)}
	for _, s := range []Suggestion{first, second} {
		if err := repo.Insert(ctx, s); err != nil {
			t.Fatal(err)
		}
	}

	list, err := repo.Recent(ctx, 2)
	if err != nil || len(list) != 2 {
		t.Fatalf("lista = %+v, %v", list, err)
	}
	if list[0].ID != second.ID || list[1].ID != first.ID || list[0].Username != username || list[0].DisplayName != "Ana" || !list[0].CreatedAt.Equal(second.CreatedAt) {
		t.Errorf("lista = %+v", list)
	}

	if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, author); err != nil {
		t.Fatal(err)
	}
	if list, _ = repo.Recent(ctx, 2); len(list) > 0 && list[0].ID == second.ID {
		t.Errorf("sugestão de conta excluída continua na lista: %+v", list)
	}
}
