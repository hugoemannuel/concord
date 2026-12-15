package dota

import (
	"context"
	"os"
	"reflect"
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
	for _, a := range []Account{{UserID: id, AccountID: 1, Name: "velho"}, {UserID: id, AccountID: 4294967295, Name: "Tenacious"}} {
		if err := repo.Save(ctx, a); err != nil {
			t.Fatal(err)
		}
	}
	got, ok, err := repo.Get(ctx, id)
	if err != nil || !ok || got.AccountID != 4294967295 || got.Name != "Tenacious" || got.CreatedAt.IsZero() {
		t.Fatalf("gravada = %+v, %v, %v", got, ok, err)
	}
	if ids, err := repo.Linked(ctx, []string{id, uuid.NewString(), "x"}); err != nil || !reflect.DeepEqual(ids, []string{id}) {
		t.Fatalf("linked = %v, %v", ids, err)
	}
	if ids, err := repo.Linked(ctx, []string{"x"}); err != nil || ids != nil {
		t.Fatalf("linked sem uuid = %v, %v", ids, err)
	}
	if err := repo.Delete(ctx, id); err != nil {
		t.Fatal(err)
	}
	if _, ok, _ := repo.Get(ctx, id); ok {
		t.Fatal("não apagou")
	}
}
