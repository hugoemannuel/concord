package riot

import (
	"context"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

func TestRepositoryDB(t *testing.T) {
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
	id := uuid.NewString()
	name := "t" + strings.ReplaceAll(id, "-", "")[:12]
	if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Exec(ctx, `DELETE FROM users WHERE id = $1`, id) })
	repo := NewRepository(db)

	if _, ok, err := repo.Get(ctx, id); err != nil || ok {
		t.Fatalf("antes = %v, %v", ok, err)
	}
	if _, ok, err := repo.Get(ctx, "nao-e-uuid"); err != nil || ok {
		t.Fatalf("id inválido = %v, %v", ok, err)
	}
	if err := repo.Save(ctx, Account{UserID: id, RiotID: "Mugis#BR1", PUUID: "p-1", Platform: "br1"}); err != nil {
		t.Fatal(err)
	}
	if err := repo.Save(ctx, Account{UserID: id, RiotID: "Outro#EUW", PUUID: "p-2", Platform: "euw1"}); err != nil {
		t.Fatal(err)
	}
	// Linked: só quem tem conta; id que não é uuid e quem não informou ficam de fora.
	if got, err := repo.Linked(ctx, []string{"nao-e-uuid", uuid.NewString(), id}); err != nil || len(got) != 1 || got[0] != id {
		t.Fatalf("vinculadas = %v, %v", got, err)
	}
	if got, err := repo.Linked(ctx, nil); err != nil || len(got) != 0 {
		t.Fatalf("vinculadas de ninguém = %v, %v", got, err)
	}
	a, ok, err := repo.Get(ctx, id)
	if err != nil || !ok || a.RiotID != "Outro#EUW" || a.PUUID != "p-2" || a.Platform != "euw1" || a.CreatedAt.IsZero() {
		t.Fatalf("trocou = %+v, %v, %v", a, ok, err)
	}
	if err := repo.Delete(ctx, id); err != nil {
		t.Fatal(err)
	}
	if _, ok, _ := repo.Get(ctx, id); ok {
		t.Fatal("não apagou")
	}
	// Conta apagada leva a conta da Riot junto.
	repo.Save(ctx, Account{UserID: id, RiotID: "Mugis#BR1", PUUID: "p-1", Platform: "br1"})
	db.Exec(ctx, `DELETE FROM users WHERE id = $1`, id)
	var n int
	db.QueryRow(ctx, `SELECT COUNT(*) FROM riot_contas WHERE user_id = $1`, id).Scan(&n)
	if n != 0 {
		t.Fatal("riot_contas ficou sem dono")
	}
}
