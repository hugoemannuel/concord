package message

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/externalimage"
	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// Mensagem rica de ponta a ponta num Postgres de verdade (TEST_DATABASE_URL): o
// que entra pela rota, o que fica gravado e o que cada leitura devolve.

// fakeImages troca toda imagem de https://ok/ por uma cópia; as outras falham.
type fakeImages struct {
	copies map[string]string
	owner  string
	// during roda no meio do download.
	during func()
}

func (f *fakeImages) Localize(_ context.Context, owner string, urls []string) map[string]string {
	f.owner = owner
	if f.during != nil {
		f.during()
	}
	out := map[string]string{}
	for _, raw := range urls {
		if f.copies[raw] != "" {
			out[raw] = f.copies[raw]
		}
	}
	return out
}

type richEnv struct {
	*externalDB
	t      *testing.T
	bot    string
	images *fakeImages
	pub    *captureCreates
	router *gin.Engine
	as     string // quem está logado
}

func newRichEnv(t *testing.T) *richEnv {
	t.Helper()
	gin.SetMode(gin.TestMode)
	e := &richEnv{externalDB: newExternalDB(t), t: t, bot: uuid.NewString(), pub: &captureCreates{}}
	e.exec(`INSERT INTO users (id, username, display_name, email, password_hash, is_bot) VALUES ($1, $2::text, 'Robô', $2::text || '@ex.com', '!', TRUE)`, e.bot, "b"+e.bot[:8])
	t.Cleanup(func() { e.db.Exec(e.ctx, `DELETE FROM users WHERE id = $1`, e.bot) })
	e.exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2)`, e.destino, e.bot)
	e.perms.InvalidateServer(e.destino)
	e.images = &fakeImages{copies: map[string]string{}}
	for _, raw := range []string{"https://ok/a.png", "https://ok/b.png", "https://ok/foto.png"} {
		id := uuid.NewString()
		e.exec(`INSERT INTO external_images (id, source_hash, size_bytes) VALUES ($1, $2, 1)`, id, []byte(id))
		t.Cleanup(func() { e.db.Exec(e.ctx, `DELETE FROM external_images WHERE id = $1`, id) })
		e.images.copies[raw] = externalimage.Path + id
	}
	e.service.publisher = e.pub
	e.service.SetRoleSource(e.perms)
	e.service.SetRichMessages(e.images, e.repo)
	e.as = e.bot
	h := &Handler{service: e.service, perms: e.perms}
	e.router = gin.New()
	MessageRoutes(e.router.Group("/api"), h, func(c *gin.Context) { c.Set("userID", e.as); c.Next() })
	return e
}

func (e *richEnv) exec(sql string, args ...any) {
	e.t.Helper()
	if _, err := e.db.Exec(e.ctx, sql, args...); err != nil {
		e.t.Fatalf("%s: %v", sql, err)
	}
}

// call manda o corpo e devolve o status e a mensagem (ou o erro) da resposta.
func (e *richEnv) call(method, path, body string) (int, Message, string) {
	e.t.Helper()
	req := httptest.NewRequest(method, "/api/channels/"+e.canal+"/messages"+path, strings.NewReader(body))
	rec := httptest.NewRecorder()
	e.router.ServeHTTP(rec, req)
	var msg Message
	_ = json.Unmarshal(rec.Body.Bytes(), &msg)
	return rec.Code, msg, rec.Body.String()
}

func (e *richEnv) post(body string) Message {
	e.t.Helper()
	code, msg, raw := e.call(http.MethodPost, "", body)
	if code != http.StatusCreated {
		e.t.Fatalf("POST %s: %d %s", body, code, raw)
	}
	return msg
}

func (e *richEnv) links(messageID string) int {
	e.t.Helper()
	var n int
	if err := e.db.QueryRow(e.ctx, `SELECT count(*) FROM message_external_images WHERE message_id = $1`, messageID).Scan(&n); err != nil {
		e.t.Fatal(err)
	}
	return n
}

func TestDBRichBotMandaEmbedEBotao(t *testing.T) {
	e := newRichEnv(t)
	msg := e.post(`{"embeds":[{"title":"Deploy","description":"no ar","image":{"url":"https://ok/a.png"},"thumbnail":{"url":"https://fora/x.png"}}],
		"components":[{"type":1,"components":[{"type":2,"label":"Ver","custom_id":"ver"}]}]}`)
	if !msg.Author.IsBot || msg.WebhookID != nil || !msg.ContentIsFallback || msg.Content != "Deploy\nno ar" {
		t.Errorf("mensagem = %+v", msg)
	}
	embed := msg.Embeds[0]
	if embed.Image.ProxyURL != e.images.copies["https://ok/a.png"] || embed.Thumbnail != nil || e.images.owner != e.destino {
		t.Errorf("imagens = %+v, dono %s", embed, e.images.owner)
	}
	if msg.Components[0].Components[0].CustomID != "ver" || e.links(msg.ID) != 1 {
		t.Errorf("botões = %+v, ligações = %d", msg.Components, e.links(msg.ID))
	}
	if len(e.pub.events) != 1 || len(e.pub.events[0].Message.Embeds) != 1 {
		t.Errorf("evento = %+v", e.pub.events)
	}

	// O texto de reserva serve a resposta, a busca, a fixada e a favorita.
	reply := e.post(`{"content":"viu?","reply_to_id":"` + msg.ID + `"}`)
	if reply.ReplyTo == nil || reply.ReplyTo.Content != "Deploy\nno ar" || !reply.ReplyTo.Author.IsBot {
		t.Errorf("resposta = %+v", reply.ReplyTo)
	}
	filter, err := ParseSearchParams(url.Values{"q": {"deploy"}})
	if err != nil {
		t.Fatal(err)
	}
	page, err := e.repo.Search(e.ctx, SearchScope{ChannelIDs: []string{e.canal}}, filter, e.ana)
	if err != nil || len(page.Results) != 1 || len(page.Results[0].Embeds) != 1 {
		t.Errorf("busca = %+v, %v", page, err)
	}
	pin, err := e.repo.PinMessage(e.ctx, e.canal, msg.ID, e.bia)
	if err != nil || pin.Content != "Deploy\nno ar" || len(pin.Embeds) != 1 {
		t.Errorf("fixada = %+v, %v", pin, err)
	}
}

func TestDBRichPessoaNaoMandaEmbed(t *testing.T) {
	e := newRichEnv(t)
	e.as = e.ana
	for _, body := range []string{
		`{"content":"oi","embeds":[{"title":"x"}]}`,
		`{"content":"oi","components":[{"type":1}]}`,
	} {
		if code, _, raw := e.call(http.MethodPost, "", body); code != http.StatusBadRequest || !strings.Contains(raw, "rich_not_allowed") {
			t.Errorf("%s: %d %s", body, code, raw)
		}
	}
	msg := e.post(`{"content":"oi","embeds":[],"components":null,"allowed_mentions":{"parse":[]}}`)
	if msg.Author.IsBot || msg.SuppressMentions {
		t.Errorf("mensagem de pessoa = %+v", msg)
	}
	if code, _, raw := e.call(http.MethodPatch, "/"+msg.ID, `{"embeds":[{"title":"x"}]}`); code != http.StatusBadRequest || !strings.Contains(raw, "rich_not_allowed") {
		t.Errorf("edição: %d %s", code, raw)
	}
	if code, edited, raw := e.call(http.MethodPatch, "/"+msg.ID, `{"content":"oi!"}`); code != http.StatusOK || edited.Content != "oi!" {
		t.Errorf("edição comum: %d %s", code, raw)
	}
	// O bot também não edita a mensagem dos outros.
	e.as = e.bot
	if code, _, _ := e.call(http.MethodPatch, "/"+msg.ID, `{"embeds":[{"title":"x"}]}`); code != http.StatusForbidden {
		t.Errorf("bot editou a mensagem de outra pessoa: %d", code)
	}
}

func TestDBRichErrosTrazemOCaminho(t *testing.T) {
	e := newRichEnv(t)
	cases := []struct{ body, want string }{
		{`{"embeds":[{"title":"x","fields":[{"value":"b"}]}],"components":[{"type":2}],"allowed_mentions":{"parse":["x"]}}`, `embeds[0].fields[0].name: é obrigatório; components[0].type: precisa ser 1`},
		{`{"content":" ","allowed_mentions":{"parse":[]}}`, "content: escreva um texto ou mande ao menos um embed"},
		{`{"content":"` + strings.Repeat("a", MaxMessageLength+1) + `","embeds":[{"title":"x"}]}`, "content: tem 4001 letras; o máximo é 4000"},
	}
	for _, c := range cases {
		code, _, raw := e.call(http.MethodPost, "", c.body)
		if code != http.StatusBadRequest || !strings.Contains(raw, c.want) || !strings.Contains(raw, `"code":"invalid_message"`) || !strings.Contains(raw, `"path"`) {
			t.Errorf("%.60s: %d %s", c.body, code, raw)
		}
	}
}

func TestDBRichEdicao(t *testing.T) {
	e := newRichEnv(t)
	msg := e.post(`{"embeds":[{"title":"Antes","image":{"url":"https://ok/a.png"}}],"components":[{"type":1,"components":[{"type":2,"label":"Ver","custom_id":"ver"}]}]}`)
	edit := func(body string) Message {
		t.Helper()
		code, edited, raw := e.call(http.MethodPatch, "/"+msg.ID, body)
		if code != http.StatusOK {
			t.Fatalf("PATCH %s: %d %s", body, code, raw)
		}
		return edited
	}
	got := edit(`{"embeds":[{"title":"Depois","image":{"url":"https://ok/b.png"}}]}`)
	if got.Content != "Depois" || !got.ContentIsFallback || len(got.Components) != 1 || got.EditedAt == nil || e.links(msg.ID) != 1 {
		t.Errorf("troca do embed = %+v, ligações = %d", got, e.links(msg.ID))
	}
	got = edit(`{"content":"texto"}`)
	if got.Content != "texto" || got.ContentIsFallback || got.SuppressMentions || len(got.Embeds) != 1 {
		t.Errorf("texto no lugar da reserva = %+v", got)
	}
	got = edit(`{"components":[],"allowed_mentions":{"parse":[]}}`)
	if len(got.Components) != 0 || got.Content != "texto" || !got.SuppressMentions {
		t.Errorf("sem botões = %+v", got)
	}
	got = edit(`{"embeds":[]}`)
	if len(got.Embeds) != 0 || e.links(msg.ID) != 0 {
		t.Errorf("sem embeds = %+v", got)
	}
	if code, _, raw := e.call(http.MethodPatch, "/"+msg.ID, `{"content":"","embeds":[]}`); code != http.StatusBadRequest {
		t.Errorf("ficou vazia: %d %s", code, raw)
	}
	if code, _, raw := e.call(http.MethodPatch, "/"+msg.ID, `{"embeds":[{}]}`); code != http.StatusBadRequest || !strings.Contains(raw, "embeds[0]") {
		t.Errorf("embed vazio: %d %s", code, raw)
	}
	if code, _, _ := e.call(http.MethodPatch, "/"+msg.ID, `{}`); code != http.StatusBadRequest {
		t.Errorf("edição sem nada: %d", code)
	}
}

// Sem allowed_mentions, @all e cargo de bot não avisam ninguém; com ele, só com a
// permissão.
func TestDBRichMencoes(t *testing.T) {
	e := newRichEnv(t)
	roleID := uuid.NewString()
	e.exec(`INSERT INTO roles (id, server_id, name, position, permissions, mentionable) VALUES ($1, $2, 'Suporte', 5, 0, TRUE)`, roleID, e.destino)
	e.exec(`UPDATE roles SET permissions = permissions & ~$2::bigint WHERE server_id = $1 AND is_default`, e.destino, permission.MentionEveryone)
	e.perms.InvalidateServer(e.destino)
	const text = `"content":"@all e @suporte"`
	send := func(body string) Message {
		t.Helper()
		e.service.mentionLimiter.Release(e.bot, e.canal)
		return e.post(body)
	}
	if m := send(`{` + text + `,"mention_role_ids":["` + roleID + `"]}`); m.MentionEveryone != nil || len(m.MentionRoles) != 0 || m.SuppressMentions {
		t.Errorf("sem o campo: %+v", m)
	}
	if m := send(`{` + text + `,"allowed_mentions":{"parse":["everyone","roles"]}}`); m.MentionEveryone != nil || len(m.MentionRoles) != 1 || !m.SuppressMentions {
		t.Errorf("sem permissão de @all: %+v", m)
	}
	e.exec(`UPDATE roles SET permissions = permissions | $2::bigint WHERE server_id = $1 AND is_default`, e.destino, permission.MentionEveryone)
	e.perms.InvalidateServer(e.destino)
	if m := send(`{` + text + `,"allowed_mentions":{"parse":["everyone"]}}`); m.MentionEveryone == nil || len(m.MentionRoles) != 0 {
		t.Errorf("com permissão: %+v", m)
	}
}

func TestDBRichEncaminhadaLevaOEmbedSemOsBotoes(t *testing.T) {
	e := newRichEnv(t)
	msg := e.post(`{"embeds":[{"title":"Deploy","image":{"url":"https://ok/a.png"}}],"components":[{"type":1,"components":[{"type":2,"label":"Ver","custom_id":"ver"}]}]}`)
	copied := &Message{ID: uuid.NewString(), AuthorID: e.ana, ChannelID: &e.canal, Content: msg.Content,
		ForwardedFrom: &ForwardedFrom{MessageID: msg.ID}, Rich: msg.Rich.forwarded()}
	if err := e.repo.CreateForwarded(e.ctx, copied, nil); err != nil {
		t.Fatal(err)
	}
	got, err := e.repo.FindByID(e.ctx, copied.ID)
	if err != nil || len(got.Embeds) != 1 || len(got.Components) != 0 || !got.ContentIsFallback || e.links(copied.ID) != 1 {
		t.Errorf("cópia = %+v, %v", got, err)
	}
	// Sem a mensagem, a ligação some e a faxina pode levar o arquivo.
	e.exec(`DELETE FROM messages WHERE id = $1`, copied.ID)
	if e.links(copied.ID) != 0 {
		t.Error("a ligação ficou depois da mensagem")
	}
}

func TestDBRichSenderPublicaComNomeProprio(t *testing.T) {
	e := newRichEnv(t)
	access := NewForwardRooms(nil, e.perms, e.perms)
	sender := NewRichSender(e.service, access, e.images)
	room := Room{ChannelID: e.canal}
	outsider := uuid.NewString()
	e.exec(`INSERT INTO users (id, username, display_name, email, password_hash, is_bot, bot_kind) VALUES ($1, $2::text, 'Avisos', $2::text || '@ex.com', '!', TRUE, 'webhook')`, outsider, "w"+outsider[:8])
	t.Cleanup(func() { e.db.Exec(e.ctx, `DELETE FROM users WHERE id = $1`, outsider) })

	if _, err := sender.Publish(e.ctx, RichPost{Room: room, AuthorID: outsider, Content: "oi"}); err == nil {
		t.Fatal("quem não é do servidor publicou")
	}
	post := RichPost{Room: room, AuthorID: outsider, Content: "oi", Trusted: true, NoSlowmode: true,
		Persona:     Persona{Name: "Grafana", AvatarURL: "https://ok/foto.png"},
		Interaction: &Interaction{User: InteractionUser{ID: e.ana, DisplayName: "Ana"}, Command: "ola"}}
	msg, err := sender.Publish(e.ctx, post)
	if err != nil {
		t.Fatal(err)
	}
	if msg.Author.DisplayName != "Grafana" || orEmpty(msg.Author.AvatarURL) != e.images.copies["https://ok/foto.png"] || orEmpty(msg.WebhookID) != outsider {
		t.Errorf("autor = %+v, webhook = %v", msg.Author, msg.WebhookID)
	}
	if msg.Interaction == nil || msg.Interaction.Command != "ola" || !msg.SuppressMentions || e.links(msg.ID) != 1 {
		t.Errorf("mensagem = %+v", msg)
	}
	text := "editada"
	edited, err := sender.Edit(e.ctx, RichEdit{Room: room, MessageID: msg.ID, AuthorID: outsider, Content: &text, Trusted: true})
	if err != nil || edited.Content != text || edited.Author.DisplayName != "Grafana" || e.links(msg.ID) != 1 {
		t.Errorf("edição = %+v, %v", edited, err)
	}
	if _, err := sender.Edit(e.ctx, RichEdit{Room: room, MessageID: msg.ID, AuthorID: outsider, Content: &text}); err == nil {
		t.Error("sem Trusted, quem não é do servidor editou")
	}
	if got := sender.LocalizeEmbeds(e.ctx, e.bot, msg.Embeds); len(got) != 0 {
		t.Errorf("embeds = %+v", got)
	}
}

// Bot que responde "/play" a outro bot não dispara o comando: sai como mensagem.
func TestDBRichBotNaoRodaComando(t *testing.T) {
	e := newRichEnv(t)
	if !e.service.isBotCommand(e.ctx, e.bot, "/play x") {
		t.Error("comando de bot passou")
	}
	if e.service.isBotCommand(e.ctx, e.ana, "/play x") || e.service.isBotCommand(e.ctx, e.bot, "oi") {
		t.Error("barrou o que não devia")
	}
}

// Regressão: baixar a imagem leva segundos, e a edição que esperava por ela gravava
// de volta o texto que outra edição já tinha trocado.
func TestDBRichEdicaoLentaNaoDesfazAOutra(t *testing.T) {
	e := newRichEnv(t)
	msg := e.post(`{"content":"antes","embeds":[{"title":"x"}]}`)
	e.images.during = func() { e.exec(`UPDATE messages SET content = 'depois' WHERE id = $1`, msg.ID) }
	code, edited, raw := e.call(http.MethodPatch, "/"+msg.ID, `{"embeds":[{"title":"y","image":{"url":"https://ok/a.png"}}]}`)
	if code != http.StatusOK || edited.Content != "depois" || edited.Embeds[0].Title != "y" {
		t.Errorf("edição = %d %s", code, raw)
	}
}
