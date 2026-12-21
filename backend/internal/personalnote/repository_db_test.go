package personalnote

import (
	"context"
	"errors"
	"os"
	"reflect"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Num Postgres de verdade (TEST_DATABASE_URL, banco descartável).
type dbKit struct {
	t    *testing.T
	db   *pgxpool.Pool
	repo *Repository
}

func newDBKit(t *testing.T) dbKit {
	t.Helper()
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
	return dbKit{t, db, NewRepository(db)}
}

func (k dbKit) exec(sql string, args ...any) {
	k.t.Helper()
	if _, err := k.db.Exec(context.Background(), sql, args...); err != nil {
		k.t.Fatalf("%s: %v", sql, err)
	}
}

func (k dbKit) user() string {
	k.t.Helper()
	id := uuid.NewString()
	name := "pn" + strings.ReplaceAll(id, "-", "")[:12]
	k.exec(`INSERT INTO users (id, username, display_name, email, password_hash)
		VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, name)
	k.t.Cleanup(func() { k.db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func (k dbKit) befriend(a, b, status string) {
	k.t.Helper()
	k.exec(`INSERT INTO friendships (requester_id, addressee_id, status) VALUES ($1, $2, $3)`, a, b, status)
}

func (k dbKit) unfriend(a, b string) {
	k.t.Helper()
	k.exec(`DELETE FROM friendships WHERE requester_id IN ($1, $2) AND addressee_id IN ($1, $2)`, a, b)
}

func (k dbKit) nicknames(owner string) []Nickname {
	k.t.Helper()
	list, err := k.repo.Nicknames(context.Background(), owner)
	if err != nil {
		k.t.Fatal(err)
	}
	return list
}

func (k dbKit) note(owner, target string) string {
	k.t.Helper()
	note, err := k.repo.Note(context.Background(), owner, target)
	if err != nil {
		k.t.Fatal(err)
	}
	return note
}

func (k dbKit) set(owner, target, nickname, note string) {
	k.t.Helper()
	ctx := context.Background()
	if err := errors.Join(k.repo.SetNickname(ctx, owner, target, nickname), k.repo.SetNote(ctx, owner, target, note)); err != nil {
		k.t.Fatal(err)
	}
}

func (k dbKit) rows(owner string) (n int) {
	k.t.Helper()
	if err := k.db.QueryRow(context.Background(), `SELECT count(*) FROM personal_notes WHERE owner_id = $1`, owner).Scan(&n); err != nil {
		k.t.Fatal(err)
	}
	return n
}

func TestDBSoODonoLe(t *testing.T) {
	k := newDBKit(t)
	a, b := k.user(), k.user()
	k.befriend(b, a, "accepted")
	k.set(a, b, "Bibi", "deve um café")

	if got := k.nicknames(a); !reflect.DeepEqual(got, []Nickname{{b, "Bibi"}}) {
		t.Fatalf("apelidos do dono = %v", got)
	}
	if got := k.note(a, b); got != "deve um café" {
		t.Fatalf("nota do dono = %q", got)
	}
	if got := k.nicknames(b); len(got) != 0 {
		t.Fatalf("a pessoa anotada vê %v", got)
	}
	if got := k.note(b, a) + k.note(b, b); got != "" {
		t.Fatalf("a pessoa anotada lê %q", got)
	}
}

func TestDBApelidoSomeEVoltaComAAmizadeENotaFica(t *testing.T) {
	k := newDBKit(t)
	a, b := k.user(), k.user()
	k.befriend(a, b, "accepted")
	k.set(a, b, "Bibi", "nota")

	k.unfriend(a, b)
	if got := k.nicknames(a); len(got) != 0 {
		t.Fatalf("sem amizade ainda lista %v", got)
	}
	if k.note(a, b) != "nota" {
		t.Fatal("a nota sumiu com a amizade")
	}
	k.befriend(b, a, "pending")
	if got := k.nicknames(a); len(got) != 0 {
		t.Fatalf("pedido pendente já lista %v", got)
	}
	k.exec(`UPDATE friendships SET status = 'accepted' WHERE requester_id = $1`, b)
	if got := k.nicknames(a); len(got) != 1 || got[0].Nickname != "Bibi" {
		t.Fatalf("a amizade voltou e o apelido não: %v", got)
	}
}

func TestDBExcluirContaDeUmDosLadosApagaALinha(t *testing.T) {
	k := newDBKit(t)
	a, b, c := k.user(), k.user(), k.user()
	k.set(a, b, "", "sobre b")
	k.set(c, a, "", "sobre a")
	k.exec(`DELETE FROM users WHERE id = $1`, b)
	if n := k.rows(a); n != 0 {
		t.Fatalf("a pessoa anotada saiu e sobraram %d linhas", n)
	}
	k.set(a, c, "", "sobre c")
	k.exec(`DELETE FROM users WHERE id = $1`, a)
	if k.rows(a)+k.rows(c) != 0 {
		t.Fatal("o dono saiu e sobrou linha")
	}
}

func TestDBTirarOsDoisApagaALinha(t *testing.T) {
	k := newDBKit(t)
	a, b := k.user(), k.user()
	k.set(a, b, "Bibi", "nota")
	k.set(a, b, "", "nota")
	if k.rows(a) != 1 || k.note(a, b) != "nota" {
		t.Fatal("tirar o apelido mexeu na nota")
	}
	k.set(a, b, "", "")
	if k.rows(a) != 0 {
		t.Fatal("a linha vazia ficou")
	}
}

func TestDBPessoaInexistenteETeto(t *testing.T) {
	k := newDBKit(t)
	ctx := context.Background()
	a, b := k.user(), k.user()
	if err := k.repo.SetNote(ctx, a, uuid.NewString(), "x"); !errors.Is(err, ErrUserNotFound) {
		t.Fatalf("pessoa inexistente: %v", err)
	}
	k.set(a, b, "", "x")
	// Enche até o teto com contas descartáveis.
	mark := "pnteto" + strings.ReplaceAll(uuid.NewString(), "-", "")[:8]
	k.t.Cleanup(func() { k.db.Exec(ctx, `DELETE FROM users WHERE username LIKE $1 || '%'`, mark) })
	k.exec(`INSERT INTO users (id, username, display_name, email, password_hash)
		SELECT gen_random_uuid(), $1 || i, 'x', $1 || i || '@ex.com', 'x' FROM generate_series(1, $2::int) i`, mark, MaxPerOwner-1)
	k.exec(`INSERT INTO personal_notes (owner_id, target_id, note) SELECT $1, id, 'x' FROM users WHERE username LIKE $2 || '%'`, a, mark)

	if err := k.repo.SetNote(ctx, a, k.user(), "a mais"); !errors.Is(err, ErrLimit) {
		t.Fatalf("passou do teto: %v", err)
	}
	if err := k.repo.SetNote(ctx, a, b, "editada"); err != nil || k.note(a, b) != "editada" {
		t.Fatalf("no teto não dá para editar o que já existe: %v", err)
	}
}

func TestDBApelidosDadosPorQuemRecebe(t *testing.T) {
	k := newDBKit(t)
	author, a, b, c := k.user(), k.user(), k.user(), k.user()
	k.befriend(author, a, "accepted")
	k.befriend(b, author, "accepted")
	k.set(a, author, "Chefe", "")
	k.set(b, author, "Zé", "")
	k.set(c, author, "Ex-amigo", "")
	k.set(author, a, "Outro", "")

	got, err := k.repo.NicknamesFor(context.Background(), author, []string{a, c})
	if err != nil || !reflect.DeepEqual(got, map[string]string{a: "Chefe"}) {
		t.Fatalf("NicknamesFor = %v, %v", got, err)
	}
}
