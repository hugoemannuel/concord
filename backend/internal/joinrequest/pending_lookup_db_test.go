package joinrequest

import (
	"context"
	"os"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// Num Postgres de verdade (TEST_DATABASE_URL, já migrado).
func TestPendingLookupDB(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	ctx := context.Background()
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()

	owner, guest, serverID, otherServer := uuid.NewString(), uuid.NewString(), uuid.NewString(), uuid.NewString()
	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := db.Exec(ctx, sql, args...); err != nil {
			t.Fatal(err)
		}
	}
	for _, id := range []string{owner, guest} {
		name := "u" + id[:8]
		exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, name)
	}
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM servers WHERE id IN ($1, $2)`, serverID, otherServer)
		db.Exec(ctx, `DELETE FROM users WHERE id IN ($1, $2)`, owner, guest)
	})
	exec(`INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'Turma', '', $2)`, serverID, owner)
	exec(`INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'Outra', '', $2)`, otherServer, owner)

	r := NewRepository(db)
	if ok, err := r.HasPending(ctx, serverID, guest); err != nil || ok {
		t.Fatalf("sem pedido: %v, %v", ok, err)
	}
	req, err := r.Create(ctx, serverID, guest)
	if err != nil {
		t.Fatal(err)
	}
	if ok, err := r.HasPending(ctx, serverID, guest); err != nil || !ok {
		t.Fatalf("com pedido: %v, %v", ok, err)
	}
	if user, ok, err := r.PendingRequester(ctx, serverID, req.ID); err != nil || !ok || user != guest {
		t.Fatalf("PendingRequester = %q, %v, %v", user, ok, err)
	}
	if _, ok, _ := r.PendingRequester(ctx, otherServer, req.ID); ok {
		t.Fatal("pedido de outro servidor não vale")
	}
	if _, ok, _ := r.PendingRequester(ctx, serverID, uuid.NewString()); ok {
		t.Fatal("pedido inexistente não vale")
	}
	if _, err := r.Cancel(ctx, serverID, guest); err != nil {
		t.Fatal(err)
	}
	if _, ok, _ := r.PendingRequester(ctx, serverID, req.ID); ok {
		t.Fatal("pedido cancelado não vale")
	}
}
