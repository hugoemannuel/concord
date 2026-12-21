package forum

import (
	"context"
	"errors"
	"os"
	"reflect"
	"testing"

	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/topic"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// O SQL do fórum num Postgres de verdade (TEST_DATABASE_URL).

type dbRig struct {
	*Repository
	t      *testing.T
	ctx    context.Context
	db     *pgxpool.Pool
	topics *topic.Repository
	ana    string
	server string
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
	r := &dbRig{Repository: NewRepository(db), t: t, ctx: context.Background(), db: db, topics: topic.NewRepository(db),
		ana: uuid.NewString(), server: uuid.NewString(), forum: uuid.NewString()}
	r.exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, 'Ana', $2::text || '@ex.com', 'x')`, r.ana, "u"+r.ana[:8])
	r.exec(`INSERT INTO servers (id, name, owner_id) VALUES ($1, 's', $2)`, r.server, r.ana)
	r.exec(`INSERT INTO channels (id, server_id, name, type, created_by) VALUES ($1, $2, 'ideias', 'forum', $3)`, r.forum, r.server, r.ana)
	t.Cleanup(func() {
		_, _ = db.Exec(r.ctx, `DELETE FROM servers WHERE id = $1`, r.server)
		_, _ = db.Exec(r.ctx, `DELETE FROM users WHERE id = $1`, r.ana)
	})
	return r
}

func (r *dbRig) exec(sql string, args ...any) {
	r.t.Helper()
	if _, err := r.db.Exec(r.ctx, sql, args...); err != nil {
		r.t.Fatalf("%s: %v", sql, err)
	}
}

// post cria um post com mensagem, parado há age.
func (r *dbRig) post(title, age string, tags ...string) (id, messageID string) {
	r.t.Helper()
	id, err := r.topics.Create(r.ctx, topic.NewTopic{ServerID: r.server, ParentID: r.forum, Name: title, OwnerID: r.ana, AutoArchiveMinutes: 60, TagIDs: tags})
	if err != nil {
		r.t.Fatal(err)
	}
	messageID = uuid.NewString()
	r.exec(`INSERT INTO messages (id, author_id, channel_id, content) VALUES ($1, $2, $3, $4)`, messageID, r.ana, id, "texto de "+title)
	r.exec(`UPDATE topics SET last_activity_at = now() - $2::interval, created_at = now() + $2::interval WHERE channel_id = $1`, id, age)
	if err := r.SetFirstMessage(r.ctx, id, messageID); err != nil {
		r.t.Fatal(err)
	}
	return id, messageID
}

func titles(posts []Post) []string {
	out := []string{}
	for _, p := range posts {
		out = append(out, p.Name)
	}
	return out
}

func TestAjustesGuardamEtiquetasPeloID(t *testing.T) {
	r := newDBRig(t)
	if s, err := r.Settings(r.ctx, r.forum); err != nil || s.DefaultSort != SortActivity || len(s.Tags) != 0 {
		t.Fatalf("padrão: %+v %v", s, err)
	}
	in := Settings{ChannelID: r.forum, Guidelines: "Seja claro", DefaultSort: SortCreated, RequireTag: true, Tags: []Tag{{Name: "Bug", Emoji: "🐛"}, {Name: "Ideia"}}}
	if err := r.SaveSettings(r.ctx, in); err != nil {
		t.Fatal(err)
	}
	first, err := r.Settings(r.ctx, r.forum)
	if err != nil || first.Guidelines != "Seja claro" || !first.RequireTag || len(first.Tags) != 2 || first.Tags[0].Emoji != "🐛" {
		t.Fatalf("gravado: %+v %v", first, err)
	}
	id, _ := r.post("com bug", "0", first.Tags[0].ID, first.Tags[1].ID)

	// Renomeia a primeira, tira a segunda e põe uma nova na frente.
	first.Tags = []Tag{{Name: "Nova"}, {ID: first.Tags[0].ID, Name: "Defeito"}}
	if err := r.SaveSettings(r.ctx, first); err != nil {
		t.Fatal(err)
	}
	second, _ := r.Settings(r.ctx, r.forum)
	if second.Tags[0].Name != "Nova" || second.Tags[1] != first.Tags[1] {
		t.Errorf("etiquetas: %+v", second.Tags)
	}
	post, err := r.Post(r.ctx, r.ana, id)
	if err != nil || !reflect.DeepEqual(post.TagIDs, []string{first.Tags[1].ID}) {
		t.Errorf("o post fica com a que sobrou: %+v %v", post, err)
	}
}

func TestPostsPaginamFiltramEFixam(t *testing.T) {
	r := newDBRig(t)
	if err := r.SaveSettings(r.ctx, Settings{ChannelID: r.forum, DefaultSort: SortActivity, Tags: []Tag{{Name: "Bug"}}}); err != nil {
		t.Fatal(err)
	}
	settings, _ := r.Settings(r.ctx, r.forum)
	bug := settings.Tags[0].ID
	r.post("Ação rápida", "1 minute", bug)
	r.post("100% feito", "2 minutes")
	r.post("Velho", "3 days", bug)
	pinned, _ := r.post("Regras", "10 days")
	r.exec(`UPDATE topics SET pinned_at = now() WHERE channel_id = $1`, pinned)

	list := func(f Filter) []Post {
		t.Helper()
		posts, err := r.Posts(r.ctx, r.ana, r.forum, f)
		if err != nil {
			t.Fatal(err)
		}
		return posts
	}
	all := list(Filter{Limit: 10})
	if got := titles(all); !reflect.DeepEqual(got, []string{"Ação rápida", "100% feito", "Velho"}) {
		t.Fatalf("por atividade, com os arquivados e sem os fixados: %v", got)
	}
	next := Filter{Limit: 10, Cursor: &topic.Cursor{At: all[0].LastActivityAt, ID: all[0].ID}}
	if got := titles(list(next)); !reflect.DeepEqual(got, []string{"100% feito", "Velho"}) {
		t.Errorf("segunda página: %v", got)
	}
	if got := titles(list(Filter{Sort: SortCreated, Limit: 1})); !reflect.DeepEqual(got, []string{"Velho"}) {
		t.Errorf("por criação: %v", got)
	}
	if got := titles(list(Filter{TagID: bug, Limit: 10})); len(got) != 2 {
		t.Errorf("por etiqueta: %v", got)
	}
	if got := titles(list(Filter{Query: "acao", Limit: 10})); !reflect.DeepEqual(got, []string{"Ação rápida"}) {
		t.Errorf("título sem acento: %v", got)
	}
	if got := titles(list(Filter{Query: "0%", Limit: 10})); !reflect.DeepEqual(got, []string{"100% feito"}) {
		t.Errorf("curinga é texto: %v", got)
	}
	if got, err := r.Pinned(r.ctx, r.ana, r.forum, Filter{}); err != nil || !reflect.DeepEqual(titles(got), []string{"Regras"}) {
		t.Errorf("fixados: %v %v", titles(got), err)
	}
	if got, _ := r.Pinned(r.ctx, r.ana, r.forum, Filter{TagID: bug}); len(got) != 0 {
		t.Errorf("o filtro vale para o fixado: %v", titles(got))
	}
}

func TestDetalhesDoPost(t *testing.T) {
	r := newDBRig(t)
	id, messageID := r.post("Foto", "0")
	attach := func(kind string, position int, viewOnce bool) string {
		a := uuid.NewString()
		r.exec(`INSERT INTO message_attachments (id, message_id, uploader_id, channel_id, kind, content_type, filename, size_bytes, position, view_once)
			VALUES ($1, $2, $3, $4, $5, 'x/y', 'f', 10, $6, $7)`, a, messageID, r.ana, id, kind, position, viewOnce)
		return a
	}
	attach("video", 0, false)
	attach("image", 1, true)
	image := attach("image", 2, false)
	post, err := r.Post(r.ctx, r.ana, id)
	if err != nil || post.Author.DisplayName != "Ana" || post.Preview != "texto de Foto" || post.Image == nil || post.Image.ID != image {
		t.Fatalf("detalhes (nunca a de visualização única): %+v %v", post, err)
	}
	r.exec(`UPDATE messages SET expires_at = now() - interval '1 second' WHERE id = $1`, messageID)
	if post, _ := r.Post(r.ctx, r.ana, id); post.Preview != "" || post.Image != nil {
		t.Errorf("mensagem vencida não aparece: %+v", post)
	}
	r.exec(`DELETE FROM messages WHERE id = $1`, messageID)
	if post, err := r.Post(r.ctx, r.ana, id); err != nil || post.Preview != "" {
		t.Errorf("sem a primeira mensagem o post continua: %+v %v", post, err)
	}
	if _, err := r.Post(r.ctx, r.ana, uuid.NewString()); !errors.Is(err, topic.ErrNotFound) {
		t.Errorf("post que não existe: %v", err)
	}
}

func TestAnexoMudaDoForumParaOPost(t *testing.T) {
	r := newDBRig(t)
	id, _ := r.post("x", "0")
	pending := uuid.NewString()
	r.exec(`INSERT INTO message_attachments (id, uploader_id, channel_id, kind, content_type, filename, size_bytes) VALUES ($1, $2, $3, 'image', 'x/y', 'f', 10)`, pending, r.ana, r.forum)
	if n, err := r.MoveAttachments(r.ctx, uuid.NewString(), r.forum, id, []string{pending}); err != nil || n != 0 {
		t.Errorf("anexo dos outros não se move: %d %v", n, err)
	}
	if n, err := r.MoveAttachments(r.ctx, r.ana, r.forum, id, []string{pending, "lixo"}); err != nil || n != 1 {
		t.Errorf("movido: %d %v", n, err)
	}
}
