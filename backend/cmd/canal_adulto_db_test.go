package main

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"slices"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/server"

	"github.com/coder/websocket"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// O canal 18+ no app inteiro (ADR 0111), num Postgres de verdade: sobe todas as
// áreas como o main e confere, por HTTP e WebSocket, que quem não confirmou a
// idade não recebe nada do que está dentro do canal, por nenhum caminho.

const adultSecret = "segredo-dezoito"

type adultApp struct {
	t      *testing.T
	db     *pgxpool.Pool
	app    *app
	router *gin.Engine
	url    string
	server string
	tokens map[string]string // nome -> token de acesso
	ids    map[string]string // nome -> id
}

func newAdultApp(t *testing.T) *adultApp {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	for key, value := range map[string]string{
		"JWT_SECRET": strings.Repeat("teste-", 8), "LIVEKIT_API_KEY": "k", "LIVEKIT_API_SECRET": strings.Repeat("s", 32),
		"LIVEKIT_PORT": "1", "UPLOADS_DIR": t.TempDir(), "UPDATES_DIR": t.TempDir(), "UPLOADS_MIN_FREE_GB": "0",
	} {
		t.Setenv(key, value)
	}
	gin.SetMode(gin.TestMode)
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	if err := database.Migrate(db, "../migrations"); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	a := wire(ctx, db)
	router, _, _ := newRouter(db)
	a.registerRoutes(router)
	srv := httptest.NewServer(router)
	w := &adultApp{t: t, db: db, app: a, router: router, url: srv.URL, tokens: map[string]string{}, ids: map[string]string{}}
	t.Cleanup(func() {
		srv.Close()
		for _, id := range w.ids {
			_, _ = db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id)
		}
		cancel()
		db.Close()
	})
	w.seed(ctx)
	return w
}

// seed: um servidor do "dono" com "ana" (não confirmou), "bia" (confirma) e
// "caio" (data de nascimento de menor).
func (w *adultApp) seed(ctx context.Context) {
	w.t.Helper()
	for _, name := range []string{"dono", "ana", "bia", "caio"} {
		w.person(name)
	}
	s := &server.Server{Name: "Sala", OwnerID: w.ids["dono"]}
	if err := w.app.serverService.Create(ctx, s); err != nil {
		w.t.Fatal(err)
	}
	w.server = s.ID
	for _, name := range []string{"ana", "bia", "caio"} {
		if _, err := w.db.Exec(ctx, `INSERT INTO server_members (server_id, user_id, role) VALUES ($1, $2, 'member')`, s.ID, w.ids[name]); err != nil {
			w.t.Fatal(err)
		}
	}
	w.app.permissionService.InvalidateServer(s.ID)
	year := time.Now().Year() - 15
	w.must("caio", http.MethodPut, "/users/me/birthday", map[string]any{"day": 1, "month": 1, "year": year}, http.StatusOK)
}

// person cria uma conta com sessão, fora de qualquer servidor.
func (w *adultApp) person(name string) {
	w.t.Helper()
	ctx, id := context.Background(), uuid.NewString()
	if _, err := w.db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash, email_verified_at)
		VALUES ($1, $2::text, $3, $2::text || '@ex.com', 'x', NOW())`, id, name+id[:8], name); err != nil {
		w.t.Fatal(err)
	}
	token, err := w.app.authService.GenerateAccessToken(ctx, id)
	if err != nil {
		w.t.Fatal(err)
	}
	w.ids[name], w.tokens[name] = id, token
}

type reply struct {
	status int
	body   string
}

func (r reply) field(name string) string {
	var m map[string]any
	_ = json.Unmarshal([]byte(r.body), &m)
	s, _ := m[name].(string)
	return s
}

func (w *adultApp) send(who string, req *http.Request) reply {
	w.t.Helper()
	req.Header.Set("Authorization", "Bearer "+w.tokens[who])
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		w.t.Fatal(err)
	}
	defer res.Body.Close()
	body, _ := io.ReadAll(res.Body)
	return reply{res.StatusCode, string(body)}
}

func (w *adultApp) call(who, method, path string, body any) reply {
	w.t.Helper()
	raw, _ := json.Marshal(body)
	req, err := http.NewRequest(method, w.url+"/api"+path, bytes.NewReader(raw))
	if err != nil {
		w.t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/json")
	return w.send(who, req)
}

func (w *adultApp) must(who, method, path string, body any, status int) reply {
	w.t.Helper()
	r := w.call(who, method, path, body)
	if r.status != status {
		w.t.Fatalf("%s %s %s = %d %s; quero %d", who, method, path, r.status, r.body, status)
	}
	return r
}

func (w *adultApp) channel(name, chType string, adult bool) string {
	w.t.Helper()
	return w.must("dono", http.MethodPost, "/servers/"+w.server+"/channels",
		map[string]any{"name": name, "type": chType, "age_restricted": adult}, http.StatusCreated).field("id")
}

func (w *adultApp) upload(who, channelID string) reply {
	w.t.Helper()
	var buf bytes.Buffer
	form := multipart.NewWriter(&buf)
	part, _ := form.CreateFormFile("file", "nota.txt")
	_, _ = part.Write([]byte(adultSecret))
	_ = form.Close()
	req, _ := http.NewRequest(http.MethodPost, w.url+"/api/channels/"+channelID+"/attachments", &buf)
	req.Header.Set("Content-Type", form.FormDataContentType())
	return w.send(who, req)
}

func (w *adultApp) mediaStatus(who, attachmentID string) int {
	w.t.Helper()
	token := w.must(who, http.MethodGet, "/media/token", nil, http.StatusOK).field("token")
	return w.call(who, http.MethodGet, "/media/"+attachmentID+"?token="+token, nil).status
}

// listen abre o WebSocket, assina as salas e devolve o que chegou até agora.
func (w *adultApp) listen(who string, rooms ...string) (seen func() string) {
	w.t.Helper()
	ctx, cancel := context.WithCancel(context.Background())
	conn, _, err := websocket.Dial(ctx, strings.Replace(w.url, "http", "ws", 1)+"/ws?token="+w.tokens[who], nil)
	if err != nil {
		w.t.Fatal(err)
	}
	conn.SetReadLimit(1 << 20)
	w.t.Cleanup(func() { cancel(); _ = conn.CloseNow() })
	frames := make(chan string, 256)
	go func() {
		for {
			_, data, err := conn.Read(ctx)
			if err != nil {
				return
			}
			frames <- string(data)
		}
	}()
	for _, room := range rooms {
		raw, _ := json.Marshal(map[string]any{"type": "subscribe", "payload": map[string]string{"room": room}})
		if err := conn.Write(ctx, websocket.MessageText, raw); err != nil {
			w.t.Fatal(err)
		}
	}
	// O ping responde na mesma fila: quando o pong chega, as salas já valem e
	// tudo que foi publicado antes dele já passou.
	sync := func() string {
		_ = conn.Write(ctx, websocket.MessageText, []byte(`{"type":"ping"}`))
		var all strings.Builder
		for {
			select {
			case f := <-frames:
				if strings.Contains(f, `"type":"pong"`) {
					return all.String()
				}
				all.WriteString(f + "\n")
			case <-time.After(5 * time.Second):
				w.t.Fatal("sem pong do WebSocket")
			}
		}
	}
	sync()
	return sync
}

func TestCanal18NoAppInteiro(t *testing.T) {
	w := newAdultApp(t)

	// O aviso: quem não tem data confirma; quem tem data de menor, não.
	for _, who := range []string{"dono", "bia"} {
		if got := w.must(who, http.MethodPut, "/users/me/age-gate", nil, http.StatusOK); got.field("status") != "confirmed" {
			t.Fatalf("%s: %s", who, got.body)
		}
	}
	if got := w.must("caio", http.MethodPut, "/users/me/age-gate", nil, http.StatusForbidden); got.field("code") != "underage" {
		t.Fatalf("caio: %s", got.body)
	}

	adult, adult2, common := w.channel("adulto", "text", true), w.channel("adulto-dois", "text", true), w.channel("comum", "text", false)
	voice := w.channel("voz-adulta", "voice", true)
	attachment := w.upload("dono", adult)
	if attachment.status != http.StatusCreated {
		t.Fatalf("anexo: %+v", attachment)
	}
	msg := w.must("dono", http.MethodPost, "/channels/"+adult+"/messages",
		map[string]any{"content": adultSecret, "attachment_ids": []string{attachment.field("id")}}, http.StatusCreated).field("id")
	w.must("dono", http.MethodPut, "/channels/"+adult+"/pins/"+msg, nil, http.StatusOK)

	t.Run("continua na lista, com a marca", func(t *testing.T) {
		list := w.must("ana", http.MethodGet, "/servers/"+w.server+"/channels", nil, http.StatusOK)
		if !strings.Contains(list.body, adult) || !strings.Contains(list.body, `"age_restricted":true`) {
			t.Fatalf("lista: %s", list.body)
		}
		if layout := w.must("ana", http.MethodGet, "/servers/"+w.server+"/categories", nil, http.StatusOK); !strings.Contains(layout.body, adult) {
			t.Fatalf("organização: %s", layout.body)
		}
	})

	t.Run("histórico: erro que o app reconhece", func(t *testing.T) {
		for _, who := range []string{"ana", "caio"} {
			got := w.must(who, http.MethodGet, "/channels/"+adult+"/messages", nil, http.StatusForbidden)
			if got.field("code") != "age_restricted" || got.field("error") == "" {
				t.Fatalf("%s: %s", who, got.body)
			}
		}
		if got := w.must("bia", http.MethodGet, "/channels/"+adult+"/messages", nil, http.StatusOK); !strings.Contains(got.body, adultSecret) {
			t.Fatalf("bia não leu: %s", got.body)
		}
	})

	// Toda rota de canal que existe hoje (e as que vierem) recusa quem não confirmou.
	t.Run("todas as rotas de /channels/:channelId", func(t *testing.T) {
		n := 0
		for _, r := range w.router.Routes() {
			if !strings.HasPrefix(r.Path, "/api/channels/:channelId") {
				continue
			}
			n++
			path := strings.NewReplacer(":channelId", adult, ":messageId", msg).Replace(strings.TrimPrefix(r.Path, "/api"))
			body := map[string]any{
				"content": "oi", "emoji": "👍", "text": "oi", "suppressed": true, "option_ids": []string{uuid.NewString()},
				"question": "?", "options": []string{"a", "b"}, "channel_id": common,
			}
			got := w.call("ana", r.Method, path, body)
			if got.status < 400 || got.status >= 500 || strings.Contains(got.body, adultSecret) {
				t.Errorf("%s %s = %d %s", r.Method, r.Path, got.status, got.body)
			}
		}
		if n < 15 {
			t.Fatalf("só %d rotas conferidas: o prefixo mudou?", n)
		}
	})

	t.Run("anexo", func(t *testing.T) {
		if got := w.mediaStatus("ana", attachment.field("id")); got != http.StatusNotFound {
			t.Errorf("ana baixou o anexo: %d", got)
		}
		if got := w.mediaStatus("bia", attachment.field("id")); got != http.StatusOK {
			t.Errorf("bia não baixou: %d", got)
		}
		if got := w.upload("ana", adult); got.status != http.StatusForbidden || got.field("code") != "age_restricted" {
			t.Errorf("ana mandou anexo: %+v", got)
		}
	})

	t.Run("busca", func(t *testing.T) {
		search := "/servers/" + w.server + "/messages/search?q=" + adultSecret
		if got := w.must("ana", http.MethodGet, search, nil, http.StatusOK); strings.Contains(got.body, msg) {
			t.Errorf("a busca da ana achou: %s", got.body)
		}
		if got := w.call("bia", http.MethodGet, search, nil); !strings.Contains(got.body, msg) {
			t.Errorf("a busca da bia não achou: %d %s", got.status, got.body)
		}
	})

	t.Run("encaminhar não tira o conteúdo do canal", func(t *testing.T) {
		forward := "/channels/" + adult + "/messages/" + msg + "/forward"
		if got := w.must("bia", http.MethodPost, forward, map[string]any{"channel_id": common}, http.StatusForbidden); got.field("code") != "age_restricted_origin" {
			t.Errorf("para canal comum: %s", got.body)
		}
		w.must("bia", http.MethodPost, forward, map[string]any{"channel_id": adult2}, http.StatusCreated)
		if got := w.must("ana", http.MethodGet, "/forward/targets", nil, http.StatusOK); strings.Contains(got.body, adult) || !strings.Contains(got.body, common) {
			t.Errorf("destinos da ana: %s", got.body)
		}
	})

	t.Run("canal que vira 18+: favoritas e salas abertas", func(t *testing.T) {
		later := w.channel("vira", "text", false)
		id := w.must("dono", http.MethodPost, "/channels/"+later+"/messages", map[string]any{"content": adultSecret}, http.StatusCreated).field("id")
		w.must("ana", http.MethodPut, "/users/me/message-favorites/"+id, nil, http.StatusOK)
		ana, bia := w.listen("ana", "server:"+w.server, "channel:"+later), w.listen("bia", "server:"+w.server, "channel:"+later)

		w.must("dono", http.MethodPut, "/servers/"+w.server+"/channels/"+later, map[string]any{"name": "vira", "age_restricted": true}, http.StatusOK)
		if got := ana(); !strings.Contains(got, "channel:update") || !strings.Contains(got, "server:permissions:invalidate") {
			t.Errorf("ana não soube que o canal mudou: %s", got)
		}
		bia()
		w.must("dono", http.MethodPost, "/channels/"+later+"/messages", map[string]any{"content": adultSecret}, http.StatusCreated)
		if got := ana(); strings.Contains(got, adultSecret) {
			t.Errorf("a sala aberta continuou entregando: %s", got)
		}
		if got := bia(); !strings.Contains(got, adultSecret) {
			t.Errorf("bia não recebeu: %s", got)
		}
		got := w.must("ana", http.MethodGet, "/users/me/message-favorites", nil, http.StatusOK)
		if strings.Contains(got.body, adultSecret) || !strings.Contains(got.body, `"unavailable":true`) {
			t.Errorf("favoritas: %s", got.body)
		}
	})

	t.Run("WebSocket: sala do servidor, sala do canal e digitando", func(t *testing.T) {
		ana := w.listen("ana", "server:"+w.server, "channel:"+adult)
		bia := w.listen("bia", "server:"+w.server)
		w.must("dono", http.MethodPost, "/channels/"+adult+"/messages", map[string]any{"content": adultSecret + " @all"}, http.StatusCreated)
		w.must("dono", http.MethodPost, "/channels/"+adult+"/messages/"+msg+"/reactions", map[string]any{"emoji": "👍"}, http.StatusOK)
		if got := ana(); strings.Contains(got, adultSecret) || strings.Contains(got, "message:") {
			t.Errorf("ana recebeu: %s", got)
		}
		if got := bia(); !strings.Contains(got, adultSecret) {
			t.Errorf("bia não recebeu: %s", got)
		}
	})

	t.Run("voz e chat do canal de voz", func(t *testing.T) {
		start := map[string]any{"type": "channel", "channel_id": voice}
		for _, who := range []string{"ana", "caio"} {
			if got := w.must(who, http.MethodPost, "/calls", start, http.StatusForbidden); got.field("code") != "age_restricted" {
				t.Errorf("%s: %s", who, got.body)
			}
			w.must(who, http.MethodGet, "/channels/"+voice+"/messages", nil, http.StatusForbidden)
		}
		callID := w.must("bia", http.MethodPost, "/calls", start, http.StatusCreated).field("id")
		// A lotação continua na lista de quem não confirmou.
		if got := w.must("ana", http.MethodGet, "/calls/active?scope=server&id="+w.server, nil, http.StatusOK); !strings.Contains(got.body, callID) {
			t.Errorf("lista de voz: %s", got.body)
		}
		// Desfez a confirmação: sai da voz e perde o canal na hora.
		if got := w.must("bia", http.MethodDelete, "/users/me/age-gate", nil, http.StatusOK); got.field("status") != "none" {
			t.Errorf("desfazer: %s", got.body)
		}
		if w.app.callService.IsParticipant(callID, w.ids["bia"]) {
			t.Error("bia continuou na voz")
		}
		w.must("bia", http.MethodGet, "/channels/"+adult+"/messages", nil, http.StatusForbidden)
	})

	t.Run("quem administra desmarca sem confirmar", func(t *testing.T) {
		w.must("dono", http.MethodDelete, "/users/me/age-gate", nil, http.StatusOK)
		w.must("dono", http.MethodGet, "/channels/"+adult2+"/messages", nil, http.StatusForbidden)
		w.must("dono", http.MethodPut, "/servers/"+w.server+"/channels/"+adult2, map[string]any{"name": "livre", "age_restricted": false}, http.StatusOK)
		w.must("ana", http.MethodGet, "/channels/"+adult2+"/messages", nil, http.StatusOK)
	})
}

// A data de nascimento manda, e trocar a data de menor não abre o canal na hora.
func TestCanal18EADataDeNascimento(t *testing.T) {
	w := newAdultApp(t)
	adult := w.channel("adulto", "text", true)
	status := func(who string) string {
		return w.must(who, http.MethodGet, "/users/me/age-gate", nil, http.StatusOK).field("status")
	}
	read := func(who string) int { return w.call(who, http.MethodGet, "/channels/"+adult+"/messages", nil).status }
	birthday := func(who string, y any) {
		body := map[string]any{"day": 1, "month": 1, "year": y, "announce": false}
		if y == nil {
			body = map[string]any{"day": nil, "month": nil, "year": nil}
		}
		w.must(who, http.MethodPut, "/users/me/birthday", body, http.StatusOK)
	}
	minor, grown := time.Now().Year()-15, time.Now().Year()-30

	// Confirmou sem data; cadastrar data de menor fecha na hora.
	w.must("bia", http.MethodPut, "/users/me/age-gate", nil, http.StatusOK)
	if read("bia") != http.StatusOK {
		t.Fatal("bia confirmou e não leu")
	}
	birthday("bia", minor)
	if status("bia") != "underage" || read("bia") != http.StatusForbidden {
		t.Fatalf("com data de menor: %s, %d", status("bia"), read("bia"))
	}
	// Trocar só o ano, ou apagar a data, cai na carência de 30 dias.
	for _, change := range []any{grown, nil} {
		birthday("bia", minor)
		birthday("bia", change)
		if got := w.must("bia", http.MethodPut, "/users/me/age-gate", nil, http.StatusForbidden); got.field("code") != "birthday_changed" || got.field("available_at") == "" {
			t.Fatalf("data nova (%v): %s", change, got.body)
		}
		// Desfazer não limpa a carência.
		w.must("bia", http.MethodDelete, "/users/me/age-gate", nil, http.StatusOK)
		if status("bia") != "waiting" || read("bia") != http.StatusForbidden {
			t.Fatalf("data nova (%v): %s", change, status("bia"))
		}
	}
	// Passados os 30 dias, confirma e entra.
	if _, err := w.db.Exec(context.Background(), `UPDATE user_age_gate SET hold_until = NOW() - INTERVAL '1 minute' WHERE user_id = $1`, w.ids["bia"]); err != nil {
		t.Fatal(err)
	}
	w.must("bia", http.MethodPut, "/users/me/age-gate", nil, http.StatusOK)
	if read("bia") != http.StatusOK {
		t.Fatal("depois da carência devia entrar")
	}
	// Adulto que muda de data de adulto não perde nada.
	birthday("ana", grown)
	w.must("ana", http.MethodPut, "/users/me/age-gate", nil, http.StatusOK)
	birthday("ana", grown-1)
	if status("ana") != "confirmed" || read("ana") != http.StatusOK {
		t.Fatalf("adulto trocando a data: %s", status("ana"))
	}
	// Ninguém recebe a idade dos outros por aqui.
	for _, path := range []string{"/servers/" + w.server + "/members", "/users/" + w.ids["caio"] + "/profile"} {
		if got := w.call("ana", http.MethodGet, path, nil); slices.ContainsFunc([]string{"age_gate", "birthday_year", "underage"}, func(s string) bool { return strings.Contains(got.body, s) }) {
			t.Errorf("%s conta a idade: %s", path, got.body)
		}
	}
}

// refused confere que quem não confirmou é recusado em todas as rotas do prefixo,
// sem ver o segredo. ids troca os parâmetros da rota.
func (w *adultApp) refused(who, prefix string, ids *strings.Replacer, atLeast int) {
	w.t.Helper()
	n := 0
	for _, r := range w.router.Routes() {
		if !strings.HasPrefix(r.Path, "/api"+prefix) {
			continue
		}
		n++
		got := w.call(who, r.Method, ids.Replace(strings.TrimPrefix(r.Path, "/api")), map[string]any{
			"name": "novo nome", "title": "oi", "content": "oi", "emoji": "👍", "text": "oi", "suppressed": true,
			"question": "?", "options": []string{"a", "b"}, "option_ids": []string{uuid.NewString()}, "closed": true,
		})
		if got.status < 400 || got.status >= 500 || strings.Contains(got.body, adultSecret) {
			w.t.Errorf("%s: %s %s = %d %s", who, r.Method, r.Path, got.status, got.body)
		}
	}
	if n < atLeast {
		w.t.Fatalf("só %d rotas em %s: o prefixo mudou?", n, prefix)
	}
}

// Tópico de canal 18+ e post de fórum 18+ são canais filhos: quem não confirmou a
// idade não vê a lista, o título, a prévia nem a conversa, por nenhum caminho.
func TestCanal18ValeParaTopicoEForum(t *testing.T) {
	w := newAdultApp(t)
	for _, who := range []string{"dono", "bia"} {
		w.must(who, http.MethodPut, "/users/me/age-gate", nil, http.StatusOK)
	}
	common, adult, forum := w.channel("comum", "text", false), w.channel("adulto", "text", true), w.channel("forum-adulto", "forum", true)

	origin := w.must("dono", http.MethodPost, "/channels/"+adult+"/messages", map[string]any{"content": "origem"}, http.StatusCreated).field("id")
	topic := w.must("dono", http.MethodPost, "/channels/"+adult+"/topics", map[string]any{"name": "titulo " + adultSecret, "source_message_id": origin}, http.StatusCreated).field("id")
	inTopic := w.must("dono", http.MethodPost, "/channels/"+topic+"/messages", map[string]any{"content": adultSecret}, http.StatusCreated).field("id")
	posted := w.must("dono", http.MethodPost, "/forums/"+forum+"/posts", map[string]any{"title": "post " + adultSecret, "content": adultSecret}, http.StatusCreated)
	var created struct {
		Post struct{ ID string }
		ID   string
	}
	_ = json.Unmarshal([]byte(posted.body), &created)
	post := created.ID + created.Post.ID
	if topic == "" || post == "" {
		t.Fatalf("tópico %q, post %q: %s", topic, post, posted.body)
	}

	t.Run("o fórum fica na lista, com a marca", func(t *testing.T) {
		list := w.must("ana", http.MethodGet, "/servers/"+w.server+"/channels?include=forum", nil, http.StatusOK)
		if !strings.Contains(list.body, forum) || strings.Contains(list.body, adultSecret) {
			t.Fatalf("lista: %s", list.body)
		}
	})

	t.Run("todas as rotas", func(t *testing.T) {
		w.refused("ana", "/forums/:channelId", strings.NewReplacer(":channelId", forum), 5)
		for _, id := range []string{topic, post} {
			w.refused("ana", "/topics/:id", strings.NewReplacer(":id", id), 6)
			w.refused("ana", "/channels/:channelId", strings.NewReplacer(":channelId", id, ":messageId", inTopic), 15)
		}
		w.refused("ana", "/channels/:channelId/topics", strings.NewReplacer(":channelId", adult), 2)
	})

	t.Run("o erro diz que falta confirmar", func(t *testing.T) {
		for _, path := range []string{"/channels/" + adult + "/topics", "/topics/" + topic, "/channels/" + topic + "/messages", "/forums/" + forum + "/posts", "/topics/" + post} {
			if got := w.must("ana", http.MethodGet, path, nil, http.StatusForbidden); got.field("code") != "age_restricted" {
				t.Errorf("%s: %s", path, got.body)
			}
			if got := w.must("bia", http.MethodGet, path, nil, http.StatusOK); !strings.Contains(got.body, adultSecret) {
				t.Errorf("bia não viu %s: %s", path, got.body)
			}
		}
	})

	t.Run("barra lateral e busca com tópicos", func(t *testing.T) {
		for _, path := range []string{"/servers/" + w.server + "/topics", "/servers/" + w.server + "/messages/search?topics=1&q=" + adultSecret} {
			if got := w.must("ana", http.MethodGet, path, nil, http.StatusOK); strings.Contains(got.body, adultSecret) {
				t.Errorf("ana viu %s: %s", path, got.body)
			}
		}
		if got := w.must("bia", http.MethodGet, "/servers/"+w.server+"/messages/search?topics=1&q="+adultSecret, nil, http.StatusOK); !strings.Contains(got.body, inTopic) {
			t.Errorf("bia não achou: %s", got.body)
		}
	})

	t.Run("não sai do canal por encaminhamento", func(t *testing.T) {
		if got := w.must("bia", http.MethodPost, "/channels/"+topic+"/messages/"+inTopic+"/forward", map[string]any{"channel_id": common}, http.StatusForbidden); got.field("code") != "age_restricted_origin" {
			t.Errorf("encaminhar: %s", got.body)
		}
	})

	t.Run("WebSocket", func(t *testing.T) {
		w.must("bia", http.MethodPut, "/topics/"+topic+"/members/me", nil, http.StatusOK)
		ana := w.listen("ana", "server:"+w.server, "channel:"+topic, "channel:"+post)
		bia := w.listen("bia", "server:"+w.server)
		w.must("dono", http.MethodPost, "/channels/"+topic+"/messages", map[string]any{"content": adultSecret + " @all"}, http.StatusCreated)
		w.must("dono", http.MethodPost, "/channels/"+adult+"/topics", map[string]any{"name": "outro " + adultSecret}, http.StatusCreated)
		w.must("dono", http.MethodPost, "/forums/"+forum+"/posts", map[string]any{"title": "outro " + adultSecret, "content": adultSecret}, http.StatusCreated)
		w.must("dono", http.MethodPatch, "/topics/"+topic, map[string]any{"name": "renomeado " + adultSecret}, http.StatusOK)
		if got := ana(); strings.Contains(got, adultSecret) || strings.Contains(got, "topic:") || strings.Contains(got, "forum:post") {
			t.Errorf("ana recebeu: %s", got)
		}
		if got := bia(); !strings.Contains(got, `"topic:message"`) || !strings.Contains(got, `"age_restricted":true`) {
			t.Errorf("bia não recebeu com a marca: %s", got)
		}
	})

	t.Run("fórum que vira 18+ fecha o post aberto", func(t *testing.T) {
		later := w.channel("forum-comum", "forum", false)
		res := w.must("dono", http.MethodPost, "/forums/"+later+"/posts", map[string]any{"title": "aberto", "content": "oi"}, http.StatusCreated)
		_ = json.Unmarshal([]byte(res.body), &created)
		open := created.Post.ID
		if open == "" {
			open = res.field("id")
		}
		ana := w.listen("ana", "server:"+w.server, "channel:"+open)
		w.must("dono", http.MethodPost, "/channels/"+open+"/messages", map[string]any{"content": "antes"}, http.StatusCreated)
		if got := ana(); !strings.Contains(got, "antes") {
			t.Fatalf("ana devia estar no post: %s", got)
		}
		w.must("dono", http.MethodPut, "/servers/"+w.server+"/channels/"+later, map[string]any{"name": "forum-comum", "age_restricted": true}, http.StatusOK)
		w.must("dono", http.MethodPost, "/channels/"+open+"/messages", map[string]any{"content": adultSecret}, http.StatusCreated)
		if got := ana(); strings.Contains(got, adultSecret) {
			t.Errorf("o post aberto continuou entregando: %s", got)
		}
		w.must("ana", http.MethodGet, "/channels/"+open+"/messages", nil, http.StatusForbidden)
		// E desmarcar abre de novo, sem confirmação.
		w.must("dono", http.MethodPut, "/servers/"+w.server+"/channels/"+later, map[string]any{"name": "forum-comum", "age_restricted": false}, http.StatusOK)
		w.must("ana", http.MethodGet, "/channels/"+open+"/messages", nil, http.StatusOK)
	})
}
