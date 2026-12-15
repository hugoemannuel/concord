package comunicado

import (
	"context"
	"os"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// "Todas as contas" é gente com conta ativa: bot, visitante e conta
// desativada ficam de fora.
func TestActiveAccountIDsDB(t *testing.T) {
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

	insert := func(flag string) string {
		id := uuid.NewString()
		_, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash, active, is_bot, is_guest)
			VALUES ($1, $2, $2, $3, 'x', $4, $5, $6)`,
			id, "com-"+id[:8], id+"@teste.local", flag != "inativa", flag == "bot", flag == "visitante")
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { db.Exec(ctx, `DELETE FROM users WHERE id = $1`, id) })
		return id
	}
	pessoa := insert("pessoa")
	fora := []string{insert("inativa"), insert("bot"), insert("visitante")}

	got, err := NewRepository(db).ActiveAccountIDs(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if !slices.Contains(got, pessoa) {
		t.Fatal("a conta ativa ficou de fora")
	}
	for _, id := range fora {
		if slices.Contains(got, id) {
			t.Fatalf("%s não devia receber", id)
		}
	}
}
