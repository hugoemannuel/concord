package server

import (
	"context"
	"os"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// Num Postgres de verdade (TEST_DATABASE_URL, já migrado): os servidores de uma
// pessoa e os que duas têm em comum. O servidor oficial é coberto em
// cmd/servidor_oficial_db_test.go: só pode haver um no banco.
func TestServidoresDaPessoaEEmComumDB(t *testing.T) {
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
	ana, bia := uuid.NewString(), uuid.NewString()
	t.Cleanup(func() {
		_, _ = db.Exec(ctx, `DELETE FROM servers WHERE owner_id = $1`, ana)
		_, _ = db.Exec(ctx, `DELETE FROM users WHERE id IN ($1, $2)`, ana, bia)
	})
	for _, id := range []string{ana, bia} {
		exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, "m"+id[:8])
	}
	turma, so := uuid.NewString(), uuid.NewString()
	exec(`INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'Turma', '/t.png', $3), ($2, 'Só da Ana', '', $3)`, turma, so, ana)
	exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $3), ($2, $3), ($1, $4)`, turma, so, ana, bia)

	repo := ServerRepository(db)
	list, err := repo.ListByUserID(ctx, ana)
	if err != nil || len(list) != 2 || list[0].ID != so || list[1].ID != turma {
		t.Fatalf("servidores da ana = %+v, %v; quer os dois, por nome", list, err)
	}
	if list[1].OwnerID != ana || list[1].Official {
		t.Errorf("Turma = %+v; quer a ana de dona e sem a marca de oficial", list[1])
	}
	if none, err := repo.ListByUserID(ctx, uuid.NewString()); err != nil || none == nil || len(none) != 0 {
		t.Errorf("sem servidor = %v, %v; quer lista vazia, não nula", none, err)
	}

	mutual, err := repo.MutualServers(ctx, ana, bia)
	if err != nil || len(mutual) != 1 || mutual[0].ID != turma || mutual[0].Name != "Turma" {
		t.Errorf("em comum = %+v, %v; quer só a Turma", mutual, err)
	}
}
