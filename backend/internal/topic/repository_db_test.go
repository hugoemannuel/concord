package topic

import (
	"context"
	"errors"
	"os"
	"reflect"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// O SQL dos tópicos num Postgres de verdade (TEST_DATABASE_URL, banco
// descartável): páginas, arquivamento, participantes e cascatas.

type dbRig struct {
	*Repository
	t      *testing.T
	ctx    context.Context
	db     *pgxpool.Pool
	ana    string
	bia    string
	server string
	geral  string
	forum  string
}

func newDBRig(t *testing.T) *dbRig {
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
	r := &dbRig{Repository: NewRepository(db), t: t, ctx: context.Background(), db: db,
		ana: uuid.NewString(), bia: uuid.NewString(), server: uuid.NewString(), geral: uuid.NewString(), forum: uuid.NewString()}
	for _, id := range []string{r.ana, r.bia} {
		r.exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, "u"+id[:8])
	}
	r.exec(`INSERT INTO servers (id, name, owner_id) VALUES ($1, 's', $2)`, r.server, r.ana)
	r.exec(`INSERT INTO channels (id, server_id, name, type, created_by) VALUES ($1, $3, 'geral', 'text', $4), ($2, $3, 'ideias', 'forum', $4)`, r.geral, r.forum, r.server, r.ana)
	t.Cleanup(func() {
		_, _ = db.Exec(r.ctx, `DELETE FROM servers WHERE id = $1`, r.server)
		_, _ = db.Exec(r.ctx, `DELETE FROM users WHERE id = ANY($1)`, []string{r.ana, r.bia})
	})
	return r
}

func (r *dbRig) exec(sql string, args ...any) {
	r.t.Helper()
	if _, err := r.db.Exec(r.ctx, sql, args...); err != nil {
		r.t.Fatalf("%s: %v", sql, err)
	}
}

func (r *dbRig) add(parent, name string, change func(*NewTopic)) string {
	r.t.Helper()
	n := NewTopic{ServerID: r.server, ParentID: parent, Name: name, OwnerID: r.ana, AutoArchiveMinutes: 60}
	if change != nil {
		change(&n)
	}
	id, err := r.Create(r.ctx, n)
	if err != nil {
		r.t.Fatal(err)
	}
	return id
}

func (r *dbRig) message(channelID string) string {
	id := uuid.NewString()
	r.exec(`INSERT INTO messages (id, author_id, channel_id, content) VALUES ($1, $2, $3, 'oi')`, id, r.ana, channelID)
	return id
}

func (r *dbRig) idle(id, interval string) {
	r.exec(`UPDATE topics SET last_activity_at = now() - $2::interval WHERE channel_id = $1`, id, interval)
}

func names(topics []Topic) []string {
	out := []string{}
	for _, t := range topics {
		out = append(out, t.Name)
	}
	return out
}

func TestListaPaginaPorAtividadeESeparaOsArquivados(t *testing.T) {
	r := newDBRig(t)
	a, b, c := r.add(r.geral, "a", nil), r.add(r.geral, "b", nil), r.add(r.geral, "c", nil)
	r.idle(a, "10 minutes")
	r.idle(b, "20 minutes")
	r.idle(c, "61 minutes")

	first, err := r.ListByParent(r.ctx, r.bia, r.geral, false, nil, 1)
	if err != nil || !reflect.DeepEqual(names(first), []string{"a"}) || *first[0].Joined {
		t.Fatalf("primeira: %+v %v", first, err)
	}
	next, err := r.ListByParent(r.ctx, r.bia, r.geral, false, &Cursor{At: first[0].LastActivityAt, ID: first[0].ID}, 5)
	if err != nil || !reflect.DeepEqual(names(next), []string{"b"}) {
		t.Fatalf("segunda: %v %v", names(next), err)
	}
	old, err := r.ListByParent(r.ctx, r.bia, r.geral, true, nil, 5)
	if err != nil || !reflect.DeepEqual(names(old), []string{"c"}) || !old[0].Archived {
		t.Fatalf("arquivados: %+v %v", old, err)
	}

	if reopened, err := r.Touch(r.ctx, c); err != nil || !reopened {
		t.Errorf("mensagem reabre o parado: %v %v", reopened, err)
	}
	if reopened, _ := r.Touch(r.ctx, c); reopened {
		t.Error("já aberto não reabre de novo")
	}
	if got, _ := r.Find(r.ctx, r.ana, c); got.Archived || got.MessageCount != 2 || !*got.Joined || got.MemberCount != 1 {
		t.Errorf("depois da mensagem: %+v", got)
	}
	if err := r.Untouch(r.ctx, c); err != nil {
		t.Fatal(err)
	}
}

func TestFecharReabrirEFixar(t *testing.T) {
	r := newDBRig(t)
	id := r.add(r.forum, "post", nil)
	set := func(s stored) *Topic {
		t.Helper()
		if _, err := r.Update(r.ctx, id, s); err != nil {
			t.Fatal(err)
		}
		got, err := r.Find(r.ctx, r.ana, id)
		if err != nil {
			t.Fatal(err)
		}
		return got
	}
	yes, no, name, week := true, false, "outro", 10080
	if got := set(stored{Change: Change{Closed: &yes}, Moderator: true}); !got.Archived || !got.Locked {
		t.Errorf("fechado por moderador: %+v", got)
	}
	if reopened, _ := r.Touch(r.ctx, id); reopened {
		t.Error("mensagem não reabre o trancado")
	}
	if _, err := r.Update(r.ctx, id, stored{Change: Change{Closed: &yes}}); !errors.Is(err, ErrLocked) {
		t.Errorf("quem não modera não destranca, nem na corrida: %v", err)
	}
	if got := set(stored{Change: Change{Name: &name, AutoArchiveMinutes: &week}, Moderator: true}); !got.Locked || got.Name != "outro" || got.AutoArchiveMinutes != week {
		t.Errorf("mudar o nome não mexe no cadeado: %+v", got)
	}
	r.idle(id, "30 days")
	before := set(stored{Change: Change{Closed: &no}, Moderator: true})
	if before.Archived || before.Locked {
		t.Errorf("reaberto conta como atividade: %+v", before)
	}
	r.idle(id, "1 day")
	before, _ = r.Find(r.ctx, r.ana, id)
	if got := set(stored{Change: Change{Closed: &no}}); !got.LastActivityAt.Equal(before.LastActivityAt) {
		t.Error("reabrir o que já está aberto não sobe o post")
	}
	if got := set(stored{Change: Change{Pinned: &yes}}); !got.Pinned {
		t.Errorf("fixado: %+v", got)
	}
	r.idle(id, "30 days")
	if got, _ := r.Find(r.ctx, r.ana, id); got.Archived {
		t.Error("fixado não arquiva por tempo")
	}
	if got := set(stored{Change: Change{Pinned: &no}}); got.Pinned || !got.Archived {
		t.Errorf("solto: %+v", got)
	}
}

func TestAtivosDoServidorEParticipantes(t *testing.T) {
	r := newDBRig(t)
	r.add(r.geral, "do canal", nil)
	post := r.add(r.forum, "post", nil)
	closed := r.add(r.geral, "parado", nil)
	r.idle(closed, "2 hours")

	list := func(viewer string) []string {
		t.Helper()
		got, err := r.ListActive(r.ctx, viewer, []string{r.geral}, []string{r.forum}, 10)
		if err != nil {
			t.Fatal(err)
		}
		return names(got)
	}
	if got := list(r.bia); !reflect.DeepEqual(got, []string{"do canal"}) {
		t.Errorf("post que não segue fica na tela do fórum: %v", got)
	}
	if joined, err := r.Join(r.ctx, post, r.ana, r.bia); err != nil || !reflect.DeepEqual(joined, []string{r.bia}) {
		t.Errorf("entra só quem não estava: %v %v", joined, err)
	}
	if got := list(r.bia); len(got) != 2 {
		t.Errorf("seguindo, aparece: %v", got)
	}
	if ids, err := r.Members(r.ctx, post, 10); err != nil || !reflect.DeepEqual(ids, []string{r.ana, r.bia}) {
		t.Errorf("participantes: %v %v", ids, err)
	}
	if left, err := r.Leave(r.ctx, post, r.bia); err != nil || !left {
		t.Errorf("sair: %v %v", left, err)
	}
	if ids, _ := r.AllMembers(r.ctx, post); len(ids) != 1 {
		t.Errorf("sobrou %v", ids)
	}
}

func TestOrigemEtiquetasECascata(t *testing.T) {
	r := newDBRig(t)
	source := r.message(r.geral)
	id := r.add(r.geral, "da mensagem", func(n *NewTopic) { n.SourceMessageID = &source })
	if _, err := r.Create(r.ctx, NewTopic{ServerID: r.server, ParentID: r.geral, Name: "de novo", OwnerID: r.bia, SourceMessageID: &source, AutoArchiveMinutes: 60}); !errors.Is(err, errSourceTaken) {
		t.Errorf("uma mensagem abre um tópico só: %v", err)
	}
	var channels int
	if err := r.db.QueryRow(r.ctx, `SELECT count(*) FROM channels WHERE parent_id = $1`, r.geral).Scan(&channels); err != nil || channels != 1 {
		t.Errorf("a tentativa não deixa canal solto: %d %v", channels, err)
	}
	if got, err := r.FindBySource(r.ctx, r.ana, source); err != nil || got.ID != id {
		t.Errorf("pela origem: %+v %v", got, err)
	}
	for _, tt := range []struct {
		parent, id string
		want       bool
	}{{r.geral, source, true}, {r.forum, source, false}, {r.geral, "lixo", false}} {
		if ok, err := r.SourceExists(r.ctx, tt.parent, tt.id); err != nil || ok != tt.want {
			t.Errorf("origem %q em %s: %v %v", tt.id, tt.parent, ok, err)
		}
	}

	tag, alien := uuid.NewString(), uuid.NewString()
	r.exec(`INSERT INTO forum_tags (id, channel_id, name) VALUES ($1, $2, 'bug'), ($3, $4, 'de fora')`, tag, r.forum, alien, r.geral)
	post := r.add(r.forum, "post", func(n *NewTopic) { n.TagIDs = []string{tag, alien} })
	if got, _ := r.Find(r.ctx, r.ana, post); !reflect.DeepEqual(got.TagIDs, []string{tag}) {
		t.Errorf("só etiqueta do próprio fórum: %v", got.TagIDs)
	}
	if _, err := r.Update(r.ctx, post, stored{Change: Change{TagIDs: &[]string{}}}); err != nil {
		t.Fatal(err)
	}
	if got, _ := r.Find(r.ctx, r.ana, post); len(got.TagIDs) != 0 {
		t.Errorf("etiquetas tiradas: %v", got.TagIDs)
	}

	r.message(id)
	if err := r.Delete(r.ctx, r.geral); !errors.Is(err, ErrNotFound) {
		t.Errorf("canal comum não se apaga por aqui: %v", err)
	}
	if err := r.Delete(r.ctx, id); err != nil {
		t.Fatal(err)
	}
	var left int
	if err := r.db.QueryRow(r.ctx, `SELECT (SELECT count(*) FROM messages WHERE channel_id = $1) + (SELECT count(*) FROM topic_members WHERE topic_id = $1)`, id).Scan(&left); err != nil || left != 0 {
		t.Errorf("sobrou %d linhas: %v", left, err)
	}
	if _, err := r.Find(r.ctx, r.ana, "lixo"); !errors.Is(err, ErrNotFound) {
		t.Errorf("id inválido: %v", err)
	}
	// Conta apagada sai dos participantes; o servidor leva tudo.
	r.exec(`DELETE FROM servers WHERE id = $1`, r.server)
	if _, err := r.Find(r.ctx, r.ana, post); !errors.Is(err, ErrNotFound) {
		t.Errorf("o servidor apagado leva os posts: %v", err)
	}
}
