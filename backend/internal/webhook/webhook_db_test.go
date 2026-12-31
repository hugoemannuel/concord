package webhook

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/externalimage"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/platform/media"
	"gin-quickstart/backend/internal/platform/ratelimit"
	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// O webhook de ponta a ponta num Postgres de verdade (TEST_DATABASE_URL), pelas
// rotas: criar, usar, recusar e apagar.

type memPublisher struct {
	message.EventPublisher
	created []message.CreateEvent
	updated []message.UpdateEvent
	deleted []message.DeleteEvent
}

func (p *memPublisher) PublishMessageCreate(e message.CreateEvent) { p.created = append(p.created, e) }
func (p *memPublisher) PublishMessageUpdate(e message.UpdateEvent) { p.updated = append(p.updated, e) }
func (p *memPublisher) PublishMessageDelete(e message.DeleteEvent) { p.deleted = append(p.deleted, e) }

type memAudit struct{ actions []audit.Action }

func (a *memAudit) Record(_ context.Context, e audit.Event) { a.actions = append(a.actions, e.Action) }

type memAvatars struct{ removed []*string }

func (a *memAvatars) UploadImage(c *gin.Context, apply user.ImageApply) {
	url := "/api/profile-media/nova"
	apply(c.Request.Context(), c.GetString("userID"), &url)
}
func (a *memAvatars) RemoveMediaURL(url *string) { a.removed = append(a.removed, url) }

type ampleSpace struct{}

func (ampleSpace) HasRoom(int64) bool { return true }

// offline: toda imagem de fora falha.
type offline struct{}

func (offline) Open(context.Context, string) (io.ReadCloser, error) { return nil, io.EOF }

type env struct {
	t                 *testing.T
	ctx               context.Context
	db                *pgxpool.Pool
	perms             *permission.Service
	dono, gestor, ana string
	servidor, canal   string
	router            *gin.Engine
	use               *UseHandler
	pub               *memPublisher
	audit             *memAudit
	avatars           *memAvatars
	repo              *Repository
	uploads           string
	as                string
}

func newEnv(t *testing.T) *env {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	gin.SetMode(gin.TestMode)
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	e := &env{t: t, ctx: context.Background(), db: db, pub: &memPublisher{}, audit: &memAudit{}, avatars: &memAvatars{}, repo: NewRepository(db), uploads: t.TempDir()}
	e.dono, e.gestor, e.ana = e.person(), e.person(), e.person()
	e.servidor = uuid.NewString()
	e.exec(`INSERT INTO servers (id, name, owner_id) VALUES ($1, 'Teste', $2)`, e.servidor, e.dono)
	t.Cleanup(func() {
		// Os usuários escondidos saem depois das mensagens deles.
		var authors []string
		db.QueryRow(e.ctx, `SELECT array_agg(DISTINCT u.id::text) FROM users u LEFT JOIN messages m ON m.author_id = u.id LEFT JOIN webhooks w ON w.id = u.id
			JOIN channels c ON c.id IN (m.channel_id, w.channel_id) WHERE u.bot_kind = 'webhook' AND c.server_id = $1`, e.servidor).Scan(&authors)
		db.Exec(e.ctx, `DELETE FROM servers WHERE id = $1`, e.servidor)
		db.Exec(e.ctx, `DELETE FROM users WHERE id = ANY($1::uuid[])`, authors)
	})
	e.exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2), ($1, $3), ($1, $4)`, e.servidor, e.dono, e.gestor, e.ana)
	e.exec(`INSERT INTO roles (server_id, name, position, permissions, is_default) VALUES ($1, '@everyone', 0, $2, TRUE) ON CONFLICT DO NOTHING`, e.servidor, permission.DefaultEveryone)
	role := uuid.NewString()
	e.exec(`INSERT INTO roles (id, server_id, name, position, permissions) VALUES ($1, $2, 'Gestão', 5, $3)`, role, e.servidor, permission.ManageServer|permission.MentionEveryone)
	e.exec(`INSERT INTO member_roles (server_id, user_id, role_id) VALUES ($1, $2, $3)`, e.servidor, e.gestor, role)
	e.canal = e.channel("geral", "text")

	e.perms = permission.PermissionService(permission.PermissionRepository(db))
	channels := channel.ChannelService(channel.ChannelRepository(db), nil)
	files, err := media.NewStore(e.uploads)
	if err != nil {
		t.Fatal(err)
	}
	imageFiles, err := media.NewStore(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	images := externalimage.New(externalimage.Deps{Index: externalimage.NewRepository(db), Fetch: offline{}, Files: imageFiles, Space: ampleSpace{}, MaxTotal: 1 << 30})
	messages := message.MessageRepository(db)
	service := message.MessageService(messages, e.pub, e.perms, nil, files, e.perms)
	service.SetRichMessages(images, messages)
	sender := message.NewRichSender(service, message.NewForwardRooms(nil, e.perms, e.perms), images)
	deps := Deps{Store: e.repo, Channels: channels, Perms: e.perms, Audit: e.audit}
	e.use = NewUseHandler(NewUser(deps, sender), Intake{Files: message.NewAttachmentIntake(messages, files), Images: images, Space: ampleSpace{}})
	e.router = gin.New()
	api := e.router.Group("/api")
	Routes(api, NewHandler(NewService(deps), e.avatars), func(c *gin.Context) { c.Set("userID", e.as); c.Next() })
	UseRoutes(api, e.use)
	e.as = e.gestor
	return e
}

func (e *env) exec(sql string, args ...any) {
	e.t.Helper()
	if _, err := e.db.Exec(e.ctx, sql, args...); err != nil {
		e.t.Fatalf("%s: %v", sql, err)
	}
}

func (e *env) person() string {
	id := uuid.NewString()
	e.exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, "u"+id[:8])
	e.t.Cleanup(func() { e.db.Exec(e.ctx, `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func (e *env) channel(name, kind string) string {
	id := uuid.NewString()
	e.exec(`INSERT INTO channels (id, server_id, name, type, created_by) VALUES ($1, $2, $3, $4, $5)`, id, e.servidor, name, kind, e.dono)
	if e.perms != nil {
		e.perms.InvalidateServer(e.servidor)
	}
	return id
}

func (e *env) call(method, path, contentType string, body []byte, headers ...string) *httptest.ResponseRecorder {
	e.t.Helper()
	req := httptest.NewRequest(method, path, bytes.NewReader(body))
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Set(headers[i], headers[i+1])
	}
	rec := httptest.NewRecorder()
	e.router.ServeHTTP(rec, req)
	return rec
}

func (e *env) json(method, path, body string) *httptest.ResponseRecorder {
	return e.call(method, path, "application/json", []byte(body))
}

// expect confere o status e que o corpo tem o trecho.
func (e *env) expect(rec *httptest.ResponseRecorder, status int, part string) {
	e.t.Helper()
	if rec.Code != status || !strings.Contains(rec.Body.String(), part) {
		e.t.Errorf("resposta = %d %s, quer %d com %q", rec.Code, rec.Body, status, part)
	}
}

func decode[T any](t *testing.T, rec *httptest.ResponseRecorder) (v T) {
	t.Helper()
	if err := json.Unmarshal(rec.Body.Bytes(), &v); err != nil {
		t.Fatalf("%d %s: %v", rec.Code, rec.Body, err)
	}
	return v
}

func (e *env) create(channelID, name string) Webhook {
	e.t.Helper()
	rec := e.json(http.MethodPost, "/api/channels/"+channelID+"/webhooks", `{"name":"`+name+`"}`)
	if rec.Code != http.StatusCreated {
		e.t.Fatalf("criar: %d %s", rec.Code, rec.Body)
	}
	return decode[Webhook](e.t, rec)
}

// free zera os limites, para um teste poder mandar muitas mensagens.
func (e *env) free() {
	e.use.bursts, e.use.minute = ratelimit.New(1000, burstWindow, 10), ratelimit.New(1000, burstWindow, 10)
}

func TestDBWebhookGerenciar(t *testing.T) {
	e := newEnv(t)
	w := e.create(e.canal, " Avisos  do  site ")
	if w.Name != "Avisos do site" || w.ServerID != e.servidor || w.CreatedBy == nil || w.CreatedBy.ID != e.gestor || len(w.Token) < 43 {
		t.Errorf("webhook = %+v", w)
	}
	if w.Path != "/api/webhooks/"+w.ID+"/"+w.Token || w.LastUsedAt != nil {
		t.Errorf("endereço = %q, uso = %v", w.Path, w.LastUsedAt)
	}
	if list := decode[[]Webhook](t, e.call(http.MethodGet, "/api/channels/"+e.canal+"/webhooks", "", nil)); len(list) != 1 {
		t.Errorf("lista do canal = %+v", list)
	}
	other := e.channel("outro", "text")
	renamed := decode[Webhook](t, e.json(http.MethodPatch, "/api/webhooks/"+w.ID, `{"name":"Novo","channel_id":"`+other+`"}`))
	if renamed.Name != "Novo" || renamed.ChannelID != other || renamed.Token != w.Token {
		t.Errorf("editado = %+v", renamed)
	}
	if list := decode[[]Webhook](t, e.call(http.MethodGet, "/api/servers/"+e.servidor+"/webhooks", "", nil)); len(list) != 1 || list[0].ChannelID != other {
		t.Errorf("lista do servidor = %+v", list)
	}
	rotated := decode[Webhook](t, e.json(http.MethodPost, "/api/webhooks/"+w.ID+"/token", ""))
	if rotated.Token == w.Token {
		t.Error("o token não mudou")
	}
	e.expect(e.json(http.MethodPost, w.Path, `{"content":"oi"}`), http.StatusNotFound, "webhook_not_found")
	e.expect(e.json(http.MethodPost, rotated.Path, `{"content":"oi"}`), http.StatusNoContent, "")

	e.expect(e.call(http.MethodPost, "/api/webhooks/"+w.ID+"/avatar", "", nil), http.StatusOK, "/api/profile-media/nova")
	e.expect(e.call(http.MethodDelete, "/api/webhooks/"+w.ID+"/avatar", "", nil), http.StatusOK, `"avatar_url":null`)
	if len(e.avatars.removed) != 1 || *e.avatars.removed[0] != "/api/profile-media/nova" {
		t.Errorf("fotos apagadas = %v", e.avatars.removed)
	}
	e.expect(e.call(http.MethodDelete, "/api/webhooks/"+w.ID, "", nil), http.StatusOK, "")
	e.expect(e.json(http.MethodPost, rotated.Path, `{"content":"oi"}`), http.StatusNotFound, "webhook_not_found")
	want := []audit.Action{audit.WebhookCreate, audit.WebhookUpdate, audit.WebhookToken, audit.WebhookUpdate, audit.WebhookUpdate, audit.WebhookDelete}
	if len(e.audit.actions) != len(want) {
		t.Fatalf("auditoria = %v", e.audit.actions)
	}
	for i := range want {
		if e.audit.actions[i] != want[i] {
			t.Errorf("auditoria[%d] = %s, quer %s", i, e.audit.actions[i], want[i])
		}
	}
}

func TestDBWebhookSoQuemGerencia(t *testing.T) {
	e := newEnv(t)
	w := e.create(e.canal, "Avisos")
	secret := e.channel("diretoria", "text")
	e.exec(`INSERT INTO channel_overwrites (channel_id, target_type, target_id, allow, deny) SELECT $1, 'role', id, 0, $3 FROM roles WHERE server_id = $2 AND is_default`, secret, e.servidor, permission.ViewChannel)
	e.perms.InvalidateServer(e.servidor)
	e.as = e.dono
	hidden := e.create(secret, "Secreto")

	e.as = e.gestor // gerencia, mas não vê o canal
	e.expect(e.json(http.MethodPost, "/api/channels/"+secret+"/webhooks", `{}`), http.StatusNotFound, "webhook_not_found")
	e.expect(e.json(http.MethodPatch, "/api/webhooks/"+hidden.ID, `{"name":"x"}`), http.StatusNotFound, "webhook_not_found")
	e.expect(e.json(http.MethodPatch, "/api/webhooks/"+w.ID, `{"channel_id":"`+secret+`"}`), http.StatusNotFound, "webhook_not_found")
	if list := decode[[]Webhook](t, e.call(http.MethodGet, "/api/servers/"+e.servidor+"/webhooks", "", nil)); len(list) != 1 || list[0].ID != w.ID {
		t.Errorf("a lista mostrou o canal escondido: %+v", list)
	}

	outsider := e.person()
	for _, c := range []struct {
		who, code string
		status    int
	}{{e.ana, "missing_permission", http.StatusForbidden}, {outsider, "webhook_not_found", http.StatusNotFound}} {
		e.as = c.who
		for _, r := range [][2]string{
			{http.MethodGet, "/api/channels/" + e.canal + "/webhooks"}, {http.MethodPost, "/api/channels/" + e.canal + "/webhooks"},
			{http.MethodGet, "/api/servers/" + e.servidor + "/webhooks"}, {http.MethodPatch, "/api/webhooks/" + w.ID},
			{http.MethodDelete, "/api/webhooks/" + w.ID}, {http.MethodPost, "/api/webhooks/" + w.ID + "/token"},
			{http.MethodDelete, "/api/webhooks/" + w.ID + "/avatar"},
		} {
			rec := e.json(r[0], r[1], `{"name":"x"}`)
			e.expect(rec, c.status, c.code)
			if strings.Contains(rec.Body.String(), w.Token) {
				t.Errorf("%s %s mostrou o token", r[0], r[1])
			}
		}
	}
	e.as = e.gestor
	for _, id := range []string{"x", uuid.NewString()} {
		e.expect(e.json(http.MethodPatch, "/api/webhooks/"+id, `{}`), http.StatusNotFound, "webhook_not_found")
		e.expect(e.call(http.MethodGet, "/api/channels/"+id+"/webhooks", "", nil), http.StatusNotFound, "webhook_not_found")
		e.expect(e.call(http.MethodGet, "/api/servers/"+id+"/webhooks", "", nil), http.StatusNotFound, "webhook_not_found")
	}
	e.expect(e.json(http.MethodPatch, "/api/webhooks/"+w.ID, `[`), http.StatusBadRequest, "invalid request")
	e.expect(e.json(http.MethodPost, "/api/channels/"+e.canal+"/webhooks", `[`), http.StatusBadRequest, "invalid request")
}

func TestDBWebhookOndeELimites(t *testing.T) {
	e := newEnv(t)
	system := e.channel("avisos", "text")
	e.exec(`UPDATE channels SET is_system = TRUE WHERE id = $1`, system)
	for _, id := range []string{system, e.channel("voz", "voice"), e.channel("forum", "forum")} {
		e.expect(e.json(http.MethodPost, "/api/channels/"+id+"/webhooks", `{}`), http.StatusBadRequest, "webhook_channel")
	}
	w := e.create(e.canal, "")
	if w.Name != "Webhook" {
		t.Errorf("nome padrão = %q", w.Name)
	}
	e.expect(e.json(http.MethodPatch, "/api/webhooks/"+w.ID, `{"channel_id":"`+system+`"}`), http.StatusBadRequest, "webhook_channel")
	e.expect(e.json(http.MethodPatch, "/api/webhooks/"+w.ID, `{"name":" "}`), http.StatusBadRequest, "invalid_name")
	e.expect(e.json(http.MethodPost, "/api/channels/"+e.canal+"/webhooks", `{"name":"`+strings.Repeat("a", 65)+`"}`), http.StatusBadRequest, "invalid_name")

	// Em outro servidor, mesmo gerenciando os dois, não vai.
	first := e.servidor
	e.servidor = uuid.NewString()
	e.exec(`INSERT INTO servers (id, name, owner_id) VALUES ($1, 'Outro', $2)`, e.servidor, e.gestor)
	e.exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2)`, e.servidor, e.gestor)
	e.exec(`INSERT INTO roles (server_id, name, position, permissions, is_default) VALUES ($1, '@everyone', 0, $2, TRUE) ON CONFLICT DO NOTHING`, e.servidor, permission.DefaultEveryone)
	foreign := e.channel("la", "text")
	t.Cleanup(func(id string) func() { return func() { e.db.Exec(e.ctx, `DELETE FROM servers WHERE id = $1`, id) } }(e.servidor))
	e.servidor = first
	e.expect(e.json(http.MethodPatch, "/api/webhooks/"+w.ID, `{"channel_id":"`+foreign+`"}`), http.StatusBadRequest, "mesmo servidor")

	// 20 pedidos ao mesmo tempo não passam de 15 no canal.
	var wg sync.WaitGroup
	for range 20 {
		wg.Go(func() { e.json(http.MethodPost, "/api/channels/"+e.canal+"/webhooks", `{"name":"x"}`) })
	}
	wg.Wait()
	if list, err := e.repo.ListByChannel(e.ctx, e.canal); err != nil || len(list) != MaxPerChannel {
		t.Errorf("%d webhooks no canal, %v", len(list), err)
	}
	e.expect(e.json(http.MethodPost, "/api/channels/"+e.canal+"/webhooks", `{}`), http.StatusBadRequest, "webhook_limit")
	elsewhere := e.create(e.channel("vazio", "text"), "x")
	e.expect(e.json(http.MethodPatch, "/api/webhooks/"+elsewhere.ID, `{"channel_id":"`+e.canal+`"}`), http.StatusBadRequest, "webhook_limit")
}

func TestDBWebhookMandaEditaEApaga(t *testing.T) {
	e := newEnv(t)
	e.exec(`UPDATE channels SET slowmode_seconds = 3600 WHERE id = $1`, e.canal)
	w := e.create(e.canal, "Avisos")
	e.expect(e.json(http.MethodPost, w.Path, `{"content":"/play x"}`), http.StatusNoContent, "")
	msg := decode[message.Message](t, e.json(http.MethodPost, w.Path+"?wait=true", `{"content":"Oi @all","username":"CI","avatar_url":"https://fora/x.png","embeds":[{"title":"Deploy"}],
		"components":[{"type":1,"components":[{"type":2,"style":5,"label":"Ver","url":"https://ex.com"}]}]}`))
	if msg.Author.DisplayName != "CI" || !msg.Author.IsBot || *msg.WebhookID != w.ID || msg.MentionEveryone != nil || len(msg.Embeds) != 1 || len(msg.Components) != 1 {
		t.Errorf("mensagem = %+v, autor = %+v", msg, msg.Author)
	}
	if len(e.pub.created) != 2 || e.pub.created[0].ServerID != e.servidor || e.pub.created[0].Message.Content != "/play x" || e.pub.created[0].Message.Author.DisplayName != "Avisos" {
		t.Errorf("publicadas = %+v", e.pub.created)
	}
	if found, err := e.repo.Find(e.ctx, w.ID); err != nil || found.LastUsedAt == nil {
		t.Errorf("uso não marcado: %+v, %v", found, err)
	}

	edited := decode[message.Message](t, e.json(http.MethodPatch, w.Path+"/messages/"+msg.ID, `{"content":"Pronto"}`))
	if edited.Content != "Pronto" || len(edited.Embeds) != 1 || edited.Author.DisplayName != "CI" || len(e.pub.updated) != 1 {
		t.Errorf("editada = %+v", edited)
	}
	e.expect(e.json(http.MethodPatch, w.Path+"/messages/"+msg.ID, `{}`), http.StatusBadRequest, "mande content, embeds ou components")
	e.expect(e.json(http.MethodPatch, w.Path+"/messages/"+msg.ID, `{"embeds":[{}]}`), http.StatusBadRequest, "embeds[0]: está vazio")

	// Mensagem de outro webhook e de uma pessoa: como se não existissem.
	e.free()
	other := e.create(e.canal, "Outro")
	human := uuid.NewString()
	e.exec(`INSERT INTO messages (id, author_id, channel_id, content) VALUES ($1, $2, $3, 'oi')`, human, e.ana, e.canal)
	for _, target := range []string{other.Path + "/messages/" + msg.ID, w.Path + "/messages/" + human, w.Path + "/messages/x"} {
		e.expect(e.json(http.MethodPatch, target, `{"content":"x"}`), http.StatusNotFound, "Mensagem não encontrada")
		e.expect(e.call(http.MethodDelete, target, "", nil), http.StatusNotFound, "Mensagem não encontrada")
	}
	e.expect(e.call(http.MethodDelete, w.Path+"/messages/"+msg.ID, "", nil), http.StatusNoContent, "")
	if len(e.pub.deleted) != 1 || e.pub.deleted[0].MessageID != msg.ID {
		t.Errorf("apagadas = %+v", e.pub.deleted)
	}
}

func TestDBWebhookRecusaOErrado(t *testing.T) {
	e := newEnv(t)
	w := e.create(e.canal, "Avisos")
	bad := e.json(http.MethodPost, "/api/webhooks/"+w.ID+"/errado", `{"content":"oi"}`)
	unknown := e.json(http.MethodPost, "/api/webhooks/"+uuid.NewString()+"/"+w.Token, `{"content":"oi"}`)
	e.expect(bad, http.StatusNotFound, "webhook_not_found")
	if bad.Body.String() != unknown.Body.String() {
		t.Errorf("as respostas contam qual é o erro: %s e %s", bad.Body, unknown.Body)
	}
	e.expect(e.json(http.MethodPost, "/api/webhooks/x/"+w.Token, `{}`), http.StatusNotFound, "webhook_not_found")
	info := e.call(http.MethodGet, w.Path, "", nil)
	e.expect(info, http.StatusOK, `"name":"Avisos"`)
	if strings.Contains(info.Body.String(), w.Token) {
		t.Error("a consulta devolveu o token")
	}

	e.free()
	cases := []struct {
		body   string
		status int
		want   string
	}{
		{`oi`, http.StatusBadRequest, "corpo: precisa ser um objeto JSON"},
		{`[]`, http.StatusBadRequest, "corpo: precisa ser um objeto JSON"},
		{`{}`, http.StatusBadRequest, "content: escreva um texto"},
		{`{"content":"` + strings.Repeat("a", 4001) + `"}`, http.StatusBadRequest, "content: tem 4001 letras"},
		{`{"content":"oi","username":"` + strings.Repeat("a", 81) + `"}`, http.StatusBadRequest, "username: tem 81 letras"},
		{`{"content":"oi","avatar_url":"file:///x"}`, http.StatusBadRequest, "avatar_url: precisa ser um endereço"},
		{`{"content":"oi","components":[{"type":1,"components":[{"type":2,"label":"x","custom_id":"x"}]}]}`, http.StatusBadRequest, "webhook só aceita botão de link"},
		{`{"content":"` + strings.Repeat("a", maxJSON) + `"}`, http.StatusRequestEntityTooLarge, "grande demais"},
	}
	for _, c := range cases {
		e.expect(e.json(http.MethodPost, w.Path, c.body), c.status, c.want)
	}

	// Errar o endereço muitas vezes faz o IP esperar.
	for range wrongPerMinute {
		e.json(http.MethodPost, "/api/webhooks/"+w.ID+"/errado", `{}`)
	}
	e.expect(e.json(http.MethodPost, "/api/webhooks/"+w.ID+"/errado", `{}`), http.StatusTooManyRequests, "rate_limited")
	// O endereço certo continua valendo: o GitHub e o Grafana saem por IPs divididos.
	e.expect(e.json(http.MethodPost, w.Path, `{"content":"oi"}`), http.StatusNoContent, "")
}

// Esvaziar a mensagem é erro de quem mandou, com o campo, e não falha nossa.
func TestDBWebhookEdicaoQueEsvazia(t *testing.T) {
	e := newEnv(t)
	w := e.create(e.canal, "Avisos")
	e.free()
	for body, edit := range map[string]string{`{"embeds":[{"title":"x"}]}`: `{"embeds":[]}`, `{"content":"x"}`: `{"content":""}`} {
		msg := decode[message.Message](t, e.json(http.MethodPost, w.Path+"?wait=true", body))
		e.expect(e.json(http.MethodPatch, w.Path+"/messages/"+msg.ID, edit), http.StatusBadRequest, `"path":"content"`)
	}
}

func TestDBWebhookLimiteDeEnvio(t *testing.T) {
	e := newEnv(t)
	w := e.create(e.canal, "Avisos")
	for range burst {
		e.expect(e.json(http.MethodPost, w.Path, `{"content":"oi"}`), http.StatusNoContent, "")
	}
	rec := e.json(http.MethodPost, w.Path, `{"content":"oi"}`)
	e.expect(rec, http.StatusTooManyRequests, `"retry_after":2`)
	if rec.Header().Get("Retry-After") != "2" {
		t.Errorf("Retry-After = %q", rec.Header().Get("Retry-After"))
	}
	// O limite é por webhook.
	e.expect(e.json(http.MethodPost, e.create(e.canal, "Outro").Path, `{"content":"oi"}`), http.StatusNoContent, "")
}

func TestDBWebhookTopico(t *testing.T) {
	e := newEnv(t)
	w := e.create(e.canal, "Avisos")
	e.free()
	topic := func(parent string, locked bool) string {
		id := uuid.NewString()
		e.exec(`INSERT INTO channels (id, server_id, name, type, created_by, parent_id) VALUES ($1, $2, 'topico', 'topic', $3, $4)`, id, e.servidor, e.dono, parent)
		e.exec(`INSERT INTO topics (channel_id, parent_id, locked) VALUES ($1, $2, $3)`, id, parent, locked)
		return id
	}
	open := topic(e.canal, false)
	msg := decode[message.Message](t, e.json(http.MethodPost, w.Path+"?wait=true&thread_id="+open, `{"content":"oi"}`))
	if msg.ChannelID == nil || *msg.ChannelID != open {
		t.Errorf("mensagem = %+v", msg)
	}
	e.expect(e.json(http.MethodPatch, w.Path+"/messages/"+msg.ID, `{"content":"x"}`), http.StatusNotFound, "")
	e.expect(e.json(http.MethodPatch, w.Path+"/messages/"+msg.ID+"?thread_id="+open, `{"content":"x"}`), http.StatusOK, "")
	e.expect(e.json(http.MethodPost, w.Path+"?thread_id="+topic(e.canal, true), `{"content":"oi"}`), http.StatusForbidden, "thread_locked")
	for _, id := range []string{topic(e.channel("outro", "text"), false), e.channel("comum", "text"), uuid.NewString(), "x"} {
		e.expect(e.json(http.MethodPost, w.Path+"?thread_id="+id, `{"content":"oi"}`), http.StatusNotFound, "thread_not_found")
	}
}

// @all vale pela permissão de quem criou, na hora do envio.
func TestDBWebhookMencaoEmMassa(t *testing.T) {
	e := newEnv(t)
	w := e.create(e.canal, "Avisos")
	const body = `{"content":"@all oi","allowed_mentions":{"parse":["everyone"]}}`
	if msg := decode[message.Message](t, e.json(http.MethodPost, w.Path+"?wait=true", body)); msg.MentionEveryone == nil {
		t.Errorf("quem criou pode e não avisou: %+v", msg)
	}
	e.exec(`DELETE FROM member_roles WHERE server_id = $1 AND user_id = $2`, e.servidor, e.gestor)
	e.perms.InvalidateServer(e.servidor)
	fresh := e.create2(w.ChannelID)
	if msg := decode[message.Message](t, e.json(http.MethodPost, fresh.Path+"?wait=true", body)); msg.MentionEveryone != nil {
		t.Errorf("quem criou perdeu o cargo e ainda avisa todo mundo: %+v", msg)
	}
}

// create2 grava outro webhook do gestor direto no banco (ele já não gerencia).
func (e *env) create2(channelID string) Webhook {
	e.t.Helper()
	id := uuid.NewString()
	if err := e.repo.Create(e.ctx, Webhook{ID: id, ChannelID: channelID, Name: "x", Token: newToken(), CreatedBy: &Creator{ID: e.gestor}}); err != nil {
		e.t.Fatal(err)
	}
	w, err := e.repo.Find(e.ctx, id)
	if err != nil {
		e.t.Fatal(err)
	}
	return *w
}

// Corpos de serviços que mandam no formato do Discord (testdata/README.md).
func TestDBWebhookCorposReais(t *testing.T) {
	e := newEnv(t)
	w := e.create(e.canal, "Avisos")
	e.free()
	check := map[string]func(m message.Message) bool{
		"grafana": func(m message.Message) bool {
			return m.Author.DisplayName == "Grafana" && strings.HasPrefix(m.Content, "**Firing**") && m.Embeds[0].Title == "[FIRING:1]  (val1)" && *m.Embeds[0].Color == 14037554
		},
		"uptime-kuma": func(m message.Message) bool {
			return m.Author.DisplayName == "Uptime Kuma" && m.ContentIsFallback && len(m.Embeds[0].Fields) == 5 &&
				m.Embeds[0].Timestamp == "2026-12-23T18:30:00Z" && m.Embeds[0].Fields[2].Value == "23/12/2025 15:30"
		},
		"alertmanager": func(m message.Message) bool {
			return m.Author.DisplayName == "Avisos" && strings.Contains(m.Content, "InstanceDown") && *m.Embeds[0].Color == 10038562
		},
	}
	for name, ok := range check {
		rec := e.call(http.MethodPost, w.Path+"?wait=true", "application/json", fixture(t, "discord/"+name+".json"))
		if msg := decode[message.Message](t, rec); rec.Code != http.StatusOK || !ok(msg) {
			t.Errorf("%s: %d %s", name, rec.Code, rec.Body)
		}
	}
	for _, event := range []string{"push", "pull_request", "issues", "issue_comment", "release", "workflow_run", "ping"} {
		rec := e.call(http.MethodPost, w.Path+"/github?wait=true", "application/json", fixture(t, "github/"+event+".json"), "X-GitHub-Event", event)
		if msg := decode[message.Message](t, rec); rec.Code != http.StatusOK || len(msg.Embeds) != 1 || !msg.SuppressMentions {
			t.Errorf("%s: %d %s", event, rec.Code, rec.Body)
		}
	}
	e.expect(e.call(http.MethodPost, w.Path+"/github", "application/json", []byte(`{}`), "X-GitHub-Event", "star"), http.StatusNoContent, "")
	e.expect(e.call(http.MethodPost, w.Path+"/github", "application/json", []byte(`{}`)), http.StatusBadRequest, "X-GitHub-Event")
}

func multipartForm(t *testing.T, fields map[string]string, files map[string][]byte) (string, []byte) {
	t.Helper()
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	i := 0
	for name, content := range files {
		part, err := w.CreateFormFile("files["+string(rune('0'+i%10))+"]", name)
		if err != nil {
			t.Fatal(err)
		}
		part.Write(content)
		i++
	}
	for k, v := range fields {
		w.WriteField(k, v)
	}
	w.Close()
	return w.FormDataContentType(), buf.Bytes()
}

func (e *env) stored() int {
	e.t.Helper()
	entries, err := os.ReadDir(e.uploads)
	if err != nil {
		e.t.Fatal(err)
	}
	return len(entries)
}

func TestDBWebhookArquivos(t *testing.T) {
	e := newEnv(t)
	w := e.create(e.canal, "Avisos")
	e.free()
	png := append([]byte("\x89PNG\r\n\x1a\n"), make([]byte, 64)...)
	send := func(fields map[string]string, files map[string][]byte) *httptest.ResponseRecorder {
		contentType, body := multipartForm(t, fields, files)
		return e.call(http.MethodPost, w.Path+"?wait=true", contentType, body)
	}
	msg := decode[message.Message](t, send(map[string]string{"content": "relatório", "username": "CI"}, map[string][]byte{"log.txt": []byte("tudo certo")}))
	if msg.Content != "relatório" || msg.Author.DisplayName != "CI" || len(msg.Attachments) != 1 || msg.Attachments[0].Filename != "log.txt" {
		t.Errorf("mensagem = %+v", msg)
	}
	// O gráfico do Grafana: a imagem do embed é um arquivo do envio e não aparece duas vezes.
	msg = decode[message.Message](t, send(map[string]string{"payload_json": `{"embeds":[{"title":"CPU","image":{"url":"attachment://grafico.png"}}]}`}, map[string][]byte{"grafico.png": png, "log.txt": []byte("x")}))
	if len(msg.Embeds) != 1 || msg.Embeds[0].Image == nil || !strings.HasPrefix(msg.Embeds[0].Image.ProxyURL, externalimage.Path) || len(msg.Attachments) != 1 {
		t.Errorf("mensagem = %+v", msg)
	}
	before := e.stored()
	if before != 2 {
		t.Errorf("%d arquivos guardados, quer 2", before)
	}

	// Reenviar na edição o embed recebido não perde a imagem.
	embeds, _ := json.Marshal(map[string]any{"embeds": msg.Embeds})
	edited := decode[message.Message](t, e.call(http.MethodPatch, w.Path+"/messages/"+msg.ID, "application/json", embeds))
	if len(edited.Embeds) != 1 || edited.Embeds[0].Image == nil || edited.Embeds[0].Image.ProxyURL != msg.Embeds[0].Image.ProxyURL {
		t.Errorf("editada = %+v", edited)
	}

	// Recusado: nada fica no disco nem pendente no banco.
	many := map[string][]byte{}
	for i := range 11 {
		many[string(rune('a'+i))+".txt"] = []byte("x")
	}
	e.expect(send(nil, many), http.StatusBadRequest, "até 10 arquivos")
	e.expect(send(map[string]string{"payload_json": `{"embeds":[{}]}`}, map[string][]byte{"a.txt": []byte("x")}), http.StatusBadRequest, "embeds[0]")
	e.expect(send(nil, map[string][]byte{"vazio.txt": {}}), http.StatusBadRequest, "vazio")
	e.expect(send(nil, map[string][]byte{"grande.bin": make([]byte, media.LargeFileBytes+1)}), http.StatusRequestEntityTooLarge, "grande demais")
	e.expect(e.call(http.MethodPost, w.Path, "multipart/form-data; boundary=x", []byte("--x\r\nlixo")), http.StatusBadRequest, "malformado")
	e.expect(e.call(http.MethodPost, w.Path, "multipart/form-data", []byte("x")), http.StatusBadRequest, "malformado")
	if after := e.stored(); after != before {
		t.Errorf("sobraram %d arquivos do que foi recusado", after-before)
	}
	var pending int
	if err := e.db.QueryRow(e.ctx, `SELECT count(*) FROM message_attachments WHERE uploader_id = $1 AND message_id IS NULL`, w.ID).Scan(&pending); err != nil || pending != 0 {
		t.Errorf("%d anexos pendentes, %v", pending, err)
	}
	e.use.files = ratelimit.New(1, burstWindow, 10)
	e.use.files.Hit(w.ID)
	e.expect(send(nil, map[string][]byte{"a.txt": []byte("x")}), http.StatusTooManyRequests, "rate_limited")
}

// Canal ou servidor apagado leva o webhook; o usuário escondido sai na faxina,
// quando não tem mais mensagem.
func TestDBWebhookSomeComOCanalEAFaxinaLimpa(t *testing.T) {
	e := newEnv(t)
	gone, kept := e.create(e.channel("temporario", "text"), "Vai"), e.create(e.canal, "Fica")
	e.expect(e.json(http.MethodPost, kept.Path, `{"content":"oi"}`), http.StatusNoContent, "")
	e.expect(e.call(http.MethodDelete, "/api/webhooks/"+kept.ID, "", nil), http.StatusOK, "")
	e.exec(`UPDATE users SET avatar_url = '/api/profile-media/velha' WHERE id = $1`, gone.ID)
	e.exec(`DELETE FROM channels WHERE id = $1`, gone.ChannelID)
	e.expect(e.json(http.MethodPost, gone.Path, `{"content":"oi"}`), http.StatusNotFound, "webhook_not_found")

	ctx, cancel := context.WithCancel(e.ctx)
	purge(ctx, e.repo, e.avatars)
	exists := func(id string) (found bool) {
		if err := e.db.QueryRow(e.ctx, `SELECT EXISTS (SELECT 1 FROM users WHERE id = $1)`, id).Scan(&found); err != nil {
			t.Fatal(err)
		}
		return found
	}
	if exists(gone.ID) || !exists(kept.ID) {
		t.Errorf("sem mensagem ficou: %v; com mensagem ficou: %v", exists(gone.ID), exists(kept.ID))
	}
	cancel()
	RunJanitor(ctx, e.repo, e.avatars) // com o contexto acabado, só registra e volta
}

// O token não sobra no pedido: nem um panic mais adiante o mostra.
func TestHideTokenLimpaOPedido(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	var seen string
	router.POST("/api/webhooks/:id/:token/github", hideToken, func(c *gin.Context) {
		seen = c.Request.URL.String() + c.Request.RequestURI + c.Param("token")
		if c.GetString(tokenKey) != "SEGREDO" || c.Query("wait") != "true" {
			t.Errorf("token = %q, wait = %q", c.GetString(tokenKey), c.Query("wait"))
		}
	})
	router.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodPost, "/api/webhooks/id/SEGREDO/github?wait=true", nil))
	if seen == "" || strings.Contains(seen, "SEGREDO") {
		t.Errorf("pedido = %q", seen)
	}
}

// Regressão: cada campo do formulário ia para a memória, até ~1 GB num pedido de
// 30 MB. Agora só os conhecidos entram, e o texto todo tem teto.
func TestFormularioNaoGuardaCampoDesconhecido(t *testing.T) {
	f := form{fields: map[string]json.RawMessage{}, text: maxJSON}
	read := func(fields map[string]string) (Payload, error) {
		contentType, body := multipartForm(t, fields, nil)
		boundary := strings.TrimPrefix(contentType, "multipart/form-data; boundary=")
		return f.read(context.Background(), multipart.NewReader(bytes.NewReader(body), boundary))
	}
	big := strings.Repeat("\x01", maxJSON)
	if p, err := read(map[string]string{"content": "oi", "lixo1": big, "lixo2": big}); err != nil || *p.Content != "oi" || len(f.fields) != 1 {
		t.Errorf("campos = %d, %v", len(f.fields), err)
	}
	if _, err := read(map[string]string{"content": big, "username": "a"}); !errors.Is(err, media.ErrTooLarge) {
		t.Errorf("texto acima do teto: %v", err)
	}
}
