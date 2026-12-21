package forum

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/topic"

	"github.com/gin-gonic/gin"
)

type memStore struct {
	settings Settings
	posts    []Post
	pinned   []Post
	filter   Filter
	moves    []string
	movable  int
	first    string
	err      error
}

func (m *memStore) Settings(context.Context, string) (Settings, error) { return m.settings, m.err }
func (m *memStore) SaveSettings(_ context.Context, s Settings) error {
	m.settings = s
	return m.err
}
func (m *memStore) Posts(_ context.Context, _, _ string, f Filter) ([]Post, error) {
	m.filter = f
	return m.posts[:min(len(m.posts), f.Limit)], m.err
}
func (m *memStore) Pinned(context.Context, string, string, Filter) ([]Post, error) {
	return m.pinned, m.err
}
func (m *memStore) Post(_ context.Context, _, id string) (*Post, error) {
	yes := true
	return &Post{Topic: topic.Topic{ID: id, ServerID: "s1", ParentID: "forum", Joined: &yes}}, m.err
}
func (m *memStore) MoveAttachments(_ context.Context, _, from, to string, ids []string) (int, error) {
	m.moves = append(m.moves, from+">"+to)
	return min(m.movable, len(ids)), m.err
}
func (m *memStore) SetFirstMessage(_ context.Context, _, messageID string) error {
	m.first = messageID
	return m.err
}

// memTopics: perms de cada pessoa no fórum.
type memTopics struct {
	perms     map[string]int64
	created   []topic.NewTopic
	discarded int
}

func (m *memTopics) Parent(_ context.Context, userID, parentID, chType string, want int64) (*channel.Channel, error) {
	perms := m.perms[userID]
	switch {
	case parentID != "forum" || perms&permission.ViewChannel == 0:
		return nil, permission.ErrChannelNotFound
	case !permission.Has(perms, want):
		return nil, permission.ErrMissingPermission
	}
	return &channel.Channel{ID: parentID, ServerID: "s1", Name: "ideias", Type: chType}, nil
}

func (m *memTopics) CreateIn(ctx context.Context, parent *channel.Channel, n topic.NewTopic, fill func(context.Context, *topic.Topic) error) (*topic.Topic, error) {
	name, err := topic.CleanName(n.Name)
	if err != nil {
		return nil, err
	}
	m.created = append(m.created, n)
	created := &topic.Topic{ID: "post", ServerID: parent.ServerID, ParentID: parent.ID, Name: name, OwnerID: n.OwnerID}
	if err := fill(ctx, created); err != nil {
		m.discarded++
		return nil, err
	}
	return created, nil
}

type memMessages struct{ err error }

func (m *memMessages) CreateChannelMessageWithRoles(_ context.Context, _ string, _ string, content string, _ *string, _ []string, _ *string, _ *string, _ *message.GifMetadata, _ []string) (*message.Message, error) {
	if content == "" {
		return nil, message.ErrContentRequired
	}
	return &message.Message{ID: "m1"}, m.err
}

type memEvents struct {
	log  []string
	last any
}

func (e *memEvents) PublishToChannelViewers(_, channelID, eventType string, payload any) {
	e.log, e.last = append(e.log, eventType+">"+channelID), payload
}

type memAudit struct{ events []audit.Event }

func (a *memAudit) Record(_ context.Context, e audit.Event) { a.events = append(a.events, e) }

type rig struct {
	*Service
	store    *memStore
	topics   *memTopics
	messages *memMessages
	events   *memEvents
	audit    *memAudit
	ctx      context.Context
}

func newRig() *rig {
	const member = permission.ViewChannel | permission.SendMessages | permission.AttachFiles | permission.ReadHistory
	r := &rig{
		store: &memStore{settings: Settings{ChannelID: "forum", DefaultSort: SortActivity, Tags: []Tag{{ID: "bug", Name: "Bug"}}}},
		topics: &memTopics{perms: map[string]int64{
			"ana": member, "chefe": member | permission.ManageChannels, "leitor": permission.ViewChannel | permission.ReadHistory,
			"semhistorico": permission.ViewChannel,
		}},
		messages: &memMessages{}, events: &memEvents{}, audit: &memAudit{}, ctx: context.Background(),
	}
	r.Service = NewService(Deps{Store: r.store, Topics: r.topics, Messages: r.messages, Events: r.events, Audit: r.audit})
	return r
}

func TestCriarPost(t *testing.T) {
	tests := []struct {
		name, user string
		in         NewPost
		requireTag bool
		want       error
		discarded  int
	}{
		{"membro cria", "ana", NewPost{Title: "Ideia", Content: "oi", TagIDs: []string{"bug"}}, true, nil, 0},
		{"com anexo", "ana", NewPost{Title: "Ideia", Content: "oi", AttachmentIDs: []string{"a1"}}, false, nil, 0},
		{"anexo de outra pessoa desfaz o post", "ana", NewPost{Title: "Ideia", Content: "oi", AttachmentIDs: []string{"a1", "a2"}}, false, message.ErrInvalidAttachment, 1},
		{"sem mensagem desfaz o post", "ana", NewPost{Title: "Ideia"}, false, message.ErrContentRequired, 1},
		{"sem título", "ana", NewPost{Content: "oi"}, false, topic.ErrInvalidName, 0},
		{"etiqueta obrigatória", "ana", NewPost{Title: "x", Content: "oi"}, true, topic.ErrTagRequired, 0},
		{"etiqueta de outro fórum", "ana", NewPost{Title: "x", Content: "oi", TagIDs: []string{"nada"}}, false, topic.ErrInvalidTags, 0},
		{"etiquetas demais", "ana", NewPost{Title: "x", Content: "oi", TagIDs: []string{"bug", "bug", "bug", "bug", "bug", "bug"}}, false, topic.ErrInvalidTags, 0},
		{"quem não escreve", "leitor", NewPost{Title: "x", Content: "oi"}, false, permission.ErrMissingPermission, 0},
		{"quem não vê", "bia", NewPost{Title: "x", Content: "oi"}, false, permission.ErrChannelNotFound, 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := newRig()
			r.store.movable, r.store.settings.RequireTag = 1, tt.requireTag
			_, err := r.Create(r.ctx, tt.user, "forum", tt.in)
			if !errors.Is(err, tt.want) || r.topics.discarded != tt.discarded {
				t.Fatalf("err = %v (queria %v), desfeitos = %d", err, tt.want, r.topics.discarded)
			}
			if tt.want != nil {
				if len(r.events.log) != 0 {
					t.Errorf("post que não saiu não avisa: %v", r.events.log)
				}
				return
			}
			if r.store.first != "m1" || !reflect.DeepEqual(r.events.log, []string{"forum:post>forum"}) {
				t.Errorf("primeira %q, eventos %v", r.store.first, r.events.log)
			}
			if post := r.events.last.(map[string]any)["post"].(Post); post.Joined != nil {
				t.Error("o evento não leva o que é de uma pessoa só")
			}
		})
	}
}

func TestPostDesfeitoDevolveOsAnexos(t *testing.T) {
	r := newRig()
	r.store.movable = 1
	if _, err := r.Create(r.ctx, "ana", "forum", NewPost{Title: "x", AttachmentIDs: []string{"a1"}}); err == nil {
		t.Fatal("sem texto o fake recusa")
	}
	if want := []string{"forum>post", "post>forum"}; !reflect.DeepEqual(r.store.moves, want) {
		t.Errorf("mudanças: %v", r.store.moves)
	}
}

func TestListaDePosts(t *testing.T) {
	r := newRig()
	for i := range 3 {
		r.store.posts = append(r.store.posts, Post{Topic: topic.Topic{ID: fmt.Sprint("p", i), CreatedAt: time.UnixMicro(int64(i)), LastActivityAt: time.UnixMicro(int64(10 + i))}})
	}
	r.store.pinned = []Post{{}}
	page, err := r.List(r.ctx, "leitor", "forum", Filter{Sort: SortCreated, Limit: 2})
	if err != nil || len(page.Posts) != 2 || len(page.Pinned) != 1 || page.NextCursor != "1_p1" {
		t.Fatalf("primeira página: %+v %v", page, err)
	}
	page, _ = r.List(r.ctx, "leitor", "forum", Filter{Sort: SortActivity, Limit: 2, Cursor: &topic.Cursor{}})
	if len(page.Pinned) != 0 || page.NextCursor != "11_p1" {
		t.Errorf("fixados só na primeira: %+v", page)
	}
	if page, err := r.List(r.ctx, "semhistorico", "forum", Filter{Limit: 2}); err != nil || len(page.Posts)+len(page.Pinned) != 0 {
		t.Errorf("sem o histórico a lista vem vazia: %+v %v", page, err)
	}
	if _, err := r.List(r.ctx, "bia", "forum", Filter{Limit: 2}); !errors.Is(err, permission.ErrChannelNotFound) {
		t.Errorf("quem não vê: %v", err)
	}
}

func TestRegrasDeEtiquetaNaEdicao(t *testing.T) {
	r := newRig()
	r.store.settings.RequireTag = true
	rules := TagRules{Store: r.store}
	for want, ids := range map[error][]string{nil: {"bug"}, topic.ErrTagRequired: {}, topic.ErrInvalidTags: {"nada"}} {
		if err := rules.CheckTags(r.ctx, "forum", ids); !errors.Is(err, want) {
			t.Errorf("%v: %v, queria %v", ids, err, want)
		}
	}
	r.store.err = errors.New("banco fora")
	if err := rules.CheckTags(r.ctx, "forum", nil); err != r.store.err {
		t.Errorf("err = %v", err)
	}
}

func TestAjustesDoForum(t *testing.T) {
	many := make([]Tag, MaxTags+1)
	for i := range many {
		many[i].Name = fmt.Sprint("t", i)
	}
	tests := []struct {
		name, user string
		in         Settings
		want       error
	}{
		{"quem gerencia ajusta", "chefe", Settings{Guidelines: " Seja claro. ", RequireTag: true, Tags: []Tag{{Name: " Bug ", Emoji: "🐛"}, {Name: "Ideia"}}}, nil},
		{"membro não", "ana", Settings{}, permission.ErrMissingPermission},
		{"ordem desconhecida", "chefe", Settings{DefaultSort: "acaso"}, ErrInvalidSettings},
		{"diretrizes compridas", "chefe", Settings{Guidelines: strings.Repeat("a", MaxGuidelines+1)}, ErrInvalidSettings},
		{"etiquetas demais", "chefe", Settings{Tags: many}, ErrInvalidSettings},
		{"etiqueta sem nome", "chefe", Settings{Tags: []Tag{{Name: " "}}}, ErrInvalidSettings},
		{"nome repetido", "chefe", Settings{Tags: []Tag{{Name: "Bug"}, {Name: "bug"}}}, ErrInvalidSettings},
		{"id repetido", "chefe", Settings{Tags: []Tag{{ID: "x", Name: "a"}, {ID: "x", Name: "b"}}}, ErrInvalidSettings},
		{"emoji inválido", "chefe", Settings{Tags: []Tag{{Name: "a", Emoji: "um texto"}}}, ErrInvalidSettings},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := newRig()
			got, err := r.SaveSettings(r.ctx, tt.user, "forum", tt.in)
			if !errors.Is(err, tt.want) {
				t.Fatalf("err = %v, queria %v", err, tt.want)
			}
			if tt.want != nil {
				return
			}
			if got.Guidelines != "Seja claro." || got.DefaultSort != SortActivity || got.Tags[0].Name != "Bug" || got.ChannelID != "forum" {
				t.Errorf("ajustes: %+v", got)
			}
			if !reflect.DeepEqual(r.events.log, []string{"forum:update>forum"}) || len(r.audit.events) != 1 {
				t.Errorf("eventos %v, registro %+v", r.events.log, r.audit.events)
			}
		})
	}
	r := newRig()
	if _, err := r.Service.Settings(r.ctx, "leitor", "forum"); err != nil {
		t.Errorf("quem vê lê os ajustes: %v", err)
	}
	if _, err := r.Service.Settings(r.ctx, "bia", "forum"); err == nil {
		t.Error("quem não vê, não")
	}
}

func TestBancoForaNosAjustes(t *testing.T) {
	r := newRig()
	r.store.err = errors.New("banco fora")
	if _, err := r.SaveSettings(r.ctx, "chefe", "forum", Settings{}); err != r.store.err {
		t.Errorf("err = %v", err)
	}
	if _, err := r.Create(r.ctx, "ana", "forum", NewPost{Title: "x", Content: "y"}); err != r.store.err {
		t.Errorf("err = %v", err)
	}
	if _, err := r.List(r.ctx, "ana", "forum", Filter{Limit: 1}); err != r.store.err {
		t.Errorf("err = %v", err)
	}
}

func TestRotasDoForum(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := newRig()
	r.store.posts = []Post{}
	router := gin.New()
	auth := func(c *gin.Context) { c.Set("userID", c.GetHeader("X-User")) }
	Routes(router.Group("/api"), NewHandler(r.Service), func(c *gin.Context) { c.Status(http.StatusCreated) }, auth)
	call := func(user, method, path, body string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, "/api/forums/forum"+path, strings.NewReader(body))
		req.Header.Set("X-User", user)
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)
		return w
	}
	const id = "7f1c7d2e-7c93-4f0a-9f5e-0a4b7f3f0001"
	tests := []struct {
		user, method, path, body string
		status                   int
		contains                 string
	}{
		{"ana", "GET", "", "", 200, `"tags"`},
		{"", "GET", "", "", 401, ""},
		{"", "PUT", "", "{}", 401, ""},
		{"", "POST", "/posts", "{}", 401, ""},
		{"", "GET", "/posts", "", 401, ""},
		{"chefe", "PUT", "", `{"tags":[]}`, 200, `"default_sort":"activity"`},
		{"chefe", "PUT", "", `{`, 400, "invalid_request"},
		{"chefe", "PUT", "", `{"default_sort":"x"}`, 400, "invalid_forum_settings"},
		{"ana", "PUT", "", `{}`, 403, "missing_permission"},
		{"ana", "GET", "/posts?cursor=lixo", "", 400, "invalid_cursor"},
		{"ana", "GET", "/posts?sort=created&q=%20ideia%20&tag=bug&limit=10&cursor=5_" + id, "", 200, `"posts":[]`},
		{"ana", "POST", "/posts", `{`, 400, "invalid_request"},
		{"ana", "POST", "/posts", `{"title":"x"}`, 400, "content_required"},
		{"ana", "POST", "/posts", `{"title":"x","content":"y"}`, 201, `"id":"post"`},
		{"ana", "POST", "/attachments", "", 201, ""},
	}
	for _, tt := range tests {
		w := call(tt.user, tt.method, tt.path, tt.body)
		if w.Code != tt.status || !strings.Contains(w.Body.String(), tt.contains) {
			t.Errorf("%s %s (%s): %d %s", tt.method, tt.path, tt.user, w.Code, w.Body)
		}
	}
	r.store.posts = []Post{}
	call("ana", "GET", "/posts?sort=x&q=%20ideia%20&tag=bug&limit=10", "")
	if want := (Filter{Sort: SortActivity, TagID: "bug", Query: "ideia", Limit: 11}); !reflect.DeepEqual(r.store.filter, want) {
		t.Errorf("filtro: %+v", r.store.filter)
	}
}

func TestQuemPodeAnexarNoForum(t *testing.T) {
	r := newRig()
	access := UploadAccess{Topics: r.topics}
	for user, want := range map[string]error{"ana": nil, "leitor": message.ErrNoRoomAccess, "bia": message.ErrRoomNotFound} {
		if err := access.CanWrite(r.ctx, message.Room{ChannelID: "forum"}, user); !errors.Is(err, want) {
			t.Errorf("%s: %v, queria %v", user, err, want)
		}
	}
}
