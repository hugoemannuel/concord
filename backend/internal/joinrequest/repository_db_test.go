package joinrequest

import (
	"context"
	"errors"
	"os"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// Num Postgres de verdade (TEST_DATABASE_URL, já migrado).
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
	defer db.Close()

	owner, guest, serverID := uuid.NewString(), uuid.NewString(), uuid.NewString()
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
		db.Exec(ctx, `DELETE FROM servers WHERE id = $1`, serverID)
		db.Exec(ctx, `DELETE FROM users WHERE id IN ($1, $2)`, owner, guest)
	})
	exec(`INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'Turma', '', $2)`, serverID, owner)

	r := NewRepository(db)
	if got, err := r.FindPending(ctx, serverID, guest); err != nil || got != nil {
		t.Fatalf("sem pedido: %+v, %v", got, err)
	}
	first, err := r.Create(ctx, serverID, guest)
	if err != nil {
		t.Fatal(err)
	}
	again, err := r.Create(ctx, serverID, guest)
	if err != nil || again.ID != first.ID {
		t.Fatalf("pedir de novo = %+v, %v; quer o mesmo pedido %s", again, err, first.ID)
	}
	list, err := r.ListPending(ctx, serverID)
	if err != nil || len(list) != 1 || list[0].UserID != guest || list[0].ID != first.ID {
		t.Fatalf("pendentes = %+v, %v", list, err)
	}
	if counts, err := r.CountPending(ctx, owner); err != nil || len(counts) != 0 {
		t.Fatalf("contagem de quem não é membro = %v, %v", counts, err)
	}
	exec(`INSERT INTO server_members (server_id, user_id, role) VALUES ($1, $2, 'owner')`, serverID, owner)
	if counts, err := r.CountPending(ctx, owner); err != nil || counts[serverID] != 1 {
		t.Fatalf("contagem = %v, %v; quer 1", counts, err)
	}

	if ok, err := r.Cancel(ctx, serverID, guest); err != nil || !ok {
		t.Fatalf("cancelar = %v, %v", ok, err)
	}
	if got, _ := r.FindPending(ctx, serverID, guest); got != nil {
		t.Fatalf("cancelado continua pendente: %+v", got)
	}

	req, err := r.Create(ctx, serverID, guest)
	if err != nil || req.ID == first.ID {
		t.Fatalf("pedido novo depois de cancelar = %+v, %v", req, err)
	}
	if found, err := r.FindByID(ctx, req.ID); err != nil || found.ServerID != serverID || found.Status != statusPending {
		t.Fatalf("FindByID = %+v, %v", found, err)
	}
	if _, err := r.FindByID(ctx, uuid.NewString()); !errors.Is(err, ErrNotFound) {
		t.Fatalf("FindByID inexistente: err = %v", err)
	}
	if at, err := r.LastDeclinedAt(ctx, serverID, guest); err != nil || at != nil {
		t.Fatalf("sem recusa: %v, %v", at, err)
	}
	if ok, err := r.Resolve(ctx, req.ID, statusDeclined, owner); err != nil || !ok {
		t.Fatalf("recusar = %v, %v", ok, err)
	}
	if ok, err := r.Resolve(ctx, req.ID, statusApproved, owner); err != nil || ok {
		t.Fatalf("resolver de novo = %v, %v; quer false", ok, err)
	}
	if at, err := r.LastDeclinedAt(ctx, serverID, guest); err != nil || at == nil {
		t.Fatalf("depois de recusar: %v, %v", at, err)
	}

	approved, _ := r.Create(ctx, serverID, guest)
	r.Resolve(ctx, approved.ID, statusApproved, owner)
	if err := r.Decline(ctx, approved.ID, owner); err != nil {
		t.Fatal(err)
	}
	if found, _ := r.FindByID(ctx, approved.ID); found.Status != statusDeclined {
		t.Fatalf("aprovado que não entrou = %s, quer declined", found.Status)
	}

	reopened, _ := r.Create(ctx, serverID, guest)
	r.Resolve(ctx, reopened.ID, statusApproved, owner)
	if err := r.Reopen(ctx, reopened.ID); err != nil {
		t.Fatal(err)
	}
	if found, _ := r.FindByID(ctx, reopened.ID); found.Status != statusPending {
		t.Fatalf("aprovado que falhou ao entrar = %s, quer pending", found.Status)
	}
}
