package role

import (
	"errors"
	"os"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// Num Postgres de verdade: a cor e o ícone vão e voltam pelos dois leitores de
// cargos (role e permission), e apagar o servidor solta a imagem para a faxina.
func TestEstiloEIconeNoBanco(t *testing.T) {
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
	owner, server := uuid.NewString(), uuid.NewString()
	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := db.Exec(ctx, sql, args...); err != nil {
			t.Fatalf("%s: %v", sql, err)
		}
	}
	exec(`INSERT INTO users(id,username,display_name,email,password_hash) VALUES($1,$2,$2,$3,'x')`, owner, "i"+owner[:8], owner[:8]+"@teste.dev")
	t.Cleanup(func() { _, _ = db.Exec(ctx, `DELETE FROM users WHERE id=$1`, owner) })
	exec(`INSERT INTO servers(id,name,owner_id) VALUES($1,'s',$2)`, server, owner)
	t.Cleanup(func() { _, _ = db.Exec(ctx, `DELETE FROM servers WHERE id=$1`, server) })
	// O INSERT do app antigo, que não conhece as colunas novas.
	old := uuid.NewString()
	exec(`INSERT INTO roles(id,server_id,name,color,position,permissions) VALUES($1,$2,'antigo',255,1,0)`, old, server)

	repo := RoleRepository(db)
	role := &Role{ServerID: server, Name: "arte", Color: ptr(1), ColorStyle: StyleGradient, ColorSecondary: ptr(2)}
	if err := repo.Create(ctx, role); err != nil {
		t.Fatal(err)
	}
	if got := colorOf(*role); got != [3]any{StyleGradient, 1, 2} {
		t.Fatalf("criado = %v", got)
	}
	role.ColorSecondary = ptr(3)
	if err := repo.Update(ctx, role); err != nil {
		t.Fatal(err)
	}

	first, second := IconPath+uuid.NewString(), IconPath+uuid.NewString()
	if _, prev, err := repo.SetIcon(ctx, server, role.ID, Icon{URL: &first}); err != nil || prev != nil {
		t.Fatalf("primeiro ícone: antigo = %v, err = %v", prev, err)
	}
	updated, prev, err := repo.SetIcon(ctx, server, role.ID, Icon{URL: &second})
	if err != nil || prev == nil || *prev != first || *updated.IconURL != second {
		t.Fatalf("troca: %+v, antigo = %v, err = %v", updated, prev, err)
	}
	if _, _, err := repo.SetIcon(ctx, uuid.NewString(), role.ID, Icon{}); !errors.Is(err, ErrRoleNotFound) {
		t.Fatalf("cargo de outro servidor: err = %v", err)
	}

	snap, err := permission.PermissionRepository(db).LoadSnapshot(ctx, server)
	if err != nil {
		t.Fatal(err)
	}
	if got := snap.Roles[role.ID]; colorOf(got) != [3]any{StyleGradient, 1, 3} || got.IconURL == nil || *got.IconURL != second {
		t.Errorf("no snapshot = %+v", got)
	}
	if got := snap.Roles[old]; colorOf(got) != [3]any{StyleSolid, 255, nil} || got.IconURL != nil {
		t.Errorf("cargo antigo = %+v", got)
	}

	inUse := func() bool {
		urls, err := repo.ImagesInUse(ctx)
		if err != nil {
			t.Fatal(err)
		}
		return slices.Contains(urls, second)
	}
	if !inUse() {
		t.Error("a imagem em uso não aparece para a faxina")
	}
	exec(`DELETE FROM servers WHERE id=$1`, server)
	if inUse() {
		t.Error("servidor apagado e a imagem ainda conta como em uso")
	}
}
