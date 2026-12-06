package push

import (
	"context"
	"os"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// Num Postgres de verdade (TEST_DATABASE_URL): quem escolheu "Não perturbe" não
// recebe push nem com o app fechado. O status que vale é o do banco: com o app
// fechado não há websocket, e a memória do Hub não sabe o status de quem está
// desconectado (nem de ninguém logo depois de um deploy).
func TestDBTokensPulamNaoPerturbe(t *testing.T) {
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
	newUser := func(status string) string {
		id := uuid.NewString()
		if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash, status) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x', $3)`, id, "p"+id[:8], status); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { db.Exec(ctx, `DELETE FROM users WHERE id = $1`, id) })
		return id
	}
	ana, bia, caio := newUser("dnd"), newUser("idle"), newUser("invisible")
	repo := NewRepository(db)
	for _, u := range []string{ana, bia, caio} {
		if err := repo.Upsert(ctx, u, "tok-"+u, "android"); err != nil {
			t.Fatal(err)
		}
	}

	got, err := repo.TokensForUsers(ctx, []string{ana, bia, caio})
	if err != nil {
		t.Fatal(err)
	}
	if _, ok := got[ana]; ok || len(got[bia]) != 1 || len(got[caio]) != 1 {
		t.Fatalf("TokensForUsers = %v: não perturbe fica de fora; ausente e invisível recebem", got)
	}
	one, err := repo.TokensForUser(ctx, ana)
	if err != nil || len(one) != 0 {
		t.Fatalf("TokensForUser(não perturbe) = %v, %v", one, err)
	}
}
