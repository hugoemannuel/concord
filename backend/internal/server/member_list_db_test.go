package server

import (
	"context"
	"os"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// A lista inteira lê os cargos de uma vez; um membro só, por subconsulta. As
// duas têm de dizer a mesma coisa de cada pessoa (TEST_DATABASE_URL).
func TestListaDeMembrosIgualAoMembroSozinhoDB(t *testing.T) {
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
	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := db.Exec(ctx, sql, args...); err != nil {
			t.Fatal(err)
		}
	}
	dono, admin, comum, semCargo := uuid.NewString(), uuid.NewString(), uuid.NewString(), uuid.NewString()
	people := []string{dono, admin, comum, semCargo}
	t.Cleanup(func() {
		_, _ = db.Exec(ctx, `DELETE FROM servers WHERE owner_id = $1`, dono)
		_, _ = db.Exec(ctx, `DELETE FROM users WHERE id = ANY($1::uuid[])`, people)
	})
	for _, id := range people {
		exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, "l"+id[:8])
	}
	turma := uuid.NewString()
	exec(`INSERT INTO servers (id, name, owner_id) VALUES ($1, 'Turma', $2)`, turma, dono)
	for _, id := range people {
		exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2)`, turma, id)
	}
	todos, gestao, enfeite := uuid.NewString(), uuid.NewString(), uuid.NewString()
	exec(`INSERT INTO roles (id, server_id, name, permissions, is_default) VALUES ($1, $2, '@everyone', 0, TRUE)`, todos, turma)
	exec(`INSERT INTO roles (id, server_id, name, permissions) VALUES ($1, $3, 'Gestão', $4), ($2, $3, 'Enfeite', 0)`, gestao, enfeite, turma, permission.ManageChannels)
	exec(`INSERT INTO member_roles (server_id, user_id, role_id) VALUES ($1, $2, $4), ($1, $2, $5), ($1, $3, $5)`, turma, admin, comum, gestao, enfeite)

	repo := ServerRepository(db)
	compare := func(want map[string]string) {
		t.Helper()
		list, err := repo.ListMembers(ctx, turma)
		if err != nil || len(list) != len(people) {
			t.Fatalf("lista = %d membros, %v; quer %d", len(list), err, len(people))
		}
		for _, m := range list {
			alone, err := repo.FindMemberByUserID(ctx, turma, m.UserID)
			if err != nil {
				t.Fatal(err)
			}
			slices.Sort(m.RoleIDs)
			slices.Sort(alone.RoleIDs)
			if m.Role != want[m.UserID] || m.Role != alone.Role || !slices.Equal(m.RoleIDs, alone.RoleIDs) {
				t.Errorf("na lista %s %v; sozinho %s %v; quer %s", m.Role, m.RoleIDs, alone.Role, alone.RoleIDs, want[m.UserID])
			}
		}
	}
	compare(map[string]string{dono: "admin", admin: "admin", comum: "member", semCargo: "member"})
	exec(`UPDATE roles SET permissions = $2 WHERE id = $1`, todos, permission.Administrator)
	compare(map[string]string{dono: "admin", admin: "admin", comum: "admin", semCargo: "admin"})
}
