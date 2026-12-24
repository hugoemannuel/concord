package apiaccess

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

type fakeResolver struct {
	creds map[string]apicredential.Credential
	err   error
}

func (f fakeResolver) Resolve(_ context.Context, token string) (apicredential.Credential, error) {
	if f.err != nil {
		return apicredential.Credential{}, f.err
	}
	if c, ok := f.creds[token]; ok {
		return c, nil
	}
	return apicredential.Credential{}, apicredential.ErrInvalid
}

// fakeReader: os servidores e canais que o bot lê.
type fakeReader map[string]bool

func (f fakeReader) ReadsServer(_ context.Context, _, id string) (bool, error) { return f[id], nil }

func (f fakeReader) ReadsChannel(_ context.Context, _, id string) (bool, error) {
	if id == "erro" {
		return true, errors.New("banco fora")
	}
	return f[id], nil
}

const (
	botToken    = "sb_bot"
	personToken = "sp_pessoa"
	oauthToken  = "so_ia"
)

func testRouter(t *testing.T, resolver Resolver) (*gin.Engine, *Gate) {
	t.Helper()
	gin.SetMode(gin.TestMode)
	gate := NewGate(resolver, fakeReader{"s-le": true, "c-le": true})
	now := time.Unix(1_800_000_000, 0)
	gate.limits.setClock(func() time.Time { return now })
	r := gin.New()
	// Como o AuthMiddleware: não sendo de API, é a sessão do app.
	r.Use(func(c *gin.Context) {
		if handled, _ := gate.Admit(c); !handled {
			c.AbortWithStatusJSON(http.StatusTeapot, gin.H{"sessao": true})
		}
	})
	ok := func(c *gin.Context) {
		cred := authctx.CredentialOf(c)
		c.JSON(http.StatusOK, gin.H{"user": c.GetString("userID"), "kind": cred.Kind, "client": cred.ClientID, "reads": cred.ReadsMessages})
	}
	r.POST("/api/channels/:channelId/messages", ok)
	r.GET("/api/friends", ok)
	r.PUT("/api/users/me/password", ok)
	r.GET("/api/servers/:id", ok)
	r.GET("/api/channels/:channelId/messages", ok)
	r.GET("/api/servers/:id/messages/search", ok)
	r.GET("/api/topics/:id", ok)
	return r, gate
}

func defaultResolver() fakeResolver {
	client := "claude"
	return fakeResolver{creds: map[string]apicredential.Credential{
		botToken:    {ID: "c1", Kind: authctx.Bot, UserID: "b1"},
		personToken: {ID: "c2", Kind: authctx.Personal, UserID: "u1", Scopes: []string{apicredential.ScopeMessagesSend}},
		oauthToken:  {ID: "c3", Kind: authctx.OAuth, UserID: "u2", ClientID: &client, Scopes: []string{apicredential.ScopeFriendsRead}},
	}}
}

func do(r http.Handler, ctx context.Context, method, path, auth string) (int, map[string]any, http.Header) {
	req := httptest.NewRequest(method, path, nil).WithContext(ctx)
	if auth != "" {
		req.Header.Set("Authorization", auth)
	}
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	var body map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &body)
	return rec.Code, body, rec.Header()
}

func TestPortaDecidePorTabelaEEscopo(t *testing.T) {
	r, _ := testRouter(t, defaultResolver())
	send, friends := "/api/channels/c1/messages", "/api/friends"
	for name, tt := range map[string]struct {
		method, path, auth string
		status             int
		code               string
	}{
		"bot com Bot":               {"POST", send, "Bot " + botToken, 200, ""},
		"bot com Bearer":            {"POST", send, "Bearer " + botToken, 200, ""},
		"pessoal com o escopo":      {"POST", send, "Bearer " + personToken, 200, ""},
		"oauth com o escopo":        {"GET", friends, "Bot " + oauthToken, 200, ""},
		"oauth sem o escopo":        {"POST", send, "Bearer " + oauthToken, 403, "missing_scope"},
		"bot não tem amigos":        {"GET", friends, "Bot " + botToken, 403, "route_not_allowed"},
		"senha, com bot":            {"PUT", "/api/users/me/password", "Bot " + botToken, 403, "route_not_allowed"},
		"senha, com pessoal":        {"PUT", "/api/users/me/password", "Bearer " + personToken, 403, "route_not_allowed"},
		"token desconhecido":        {"POST", send, "Bot sb_outro", 401, "token_invalid"},
		"sessão do app":             {"POST", send, "Bearer eyJ.a.b", 418, ""},
		"sem cabeçalho":             {"POST", send, "", 418, ""},
		"outro esquema com o token": {"POST", send, "Basic " + botToken, 418, ""},
	} {
		status, body, _ := do(r, context.Background(), tt.method, tt.path, tt.auth)
		if code, _ := body["code"].(string); status != tt.status || code != tt.code {
			t.Errorf("%s: %d %v; quer %d %q", name, status, body, tt.status, tt.code)
		}
	}
	if _, body, _ := do(r, context.Background(), "POST", send, "Bearer "+oauthToken); body["scope"] != apicredential.ScopeMessagesSend {
		t.Errorf("a recusa diz qual escopo falta: %v", body)
	}
	if _, body, _ := do(r, context.Background(), "GET", friends, "Bearer "+oauthToken); body["user"] != "u2" || body["kind"] != "oauth" || body["client"] != "claude" {
		t.Errorf("quem chama = %v", body)
	}
}

// O MCP entra pelo contexto do pedido, com a mesma tabela e os mesmos escopos.
func TestPrincipalPorDentro(t *testing.T) {
	r, _ := testRouter(t, fakeResolver{err: errors.New("não devia resolver")})
	ctx := WithPrincipal(context.Background(), apicredential.Credential{ID: "c9", Kind: authctx.OAuth, UserID: "u9", Scopes: []string{apicredential.ScopeFriendsRead}})
	if status, body, _ := do(r, ctx, "GET", "/api/friends", ""); status != 200 || body["user"] != "u9" {
		t.Errorf("por dentro: %d %v", status, body)
	}
	if status, body, _ := do(r, ctx, "POST", "/api/channels/c1/messages", ""); status != 403 || body["code"] != "missing_scope" {
		t.Errorf("sem escopo: %d %v", status, body)
	}
	if status, _, _ := do(r, ctx, "PUT", "/api/users/me/password", ""); status != 403 {
		t.Errorf("rota fechada: %d", status)
	}
	// Nenhum cabeçalho vira principal.
	req := httptest.NewRequest("GET", "/api/friends", nil)
	for _, h := range []string{"principalKey", "X-User-Id", "X-Principal", "userID"} {
		req.Header.Set(h, "u9")
	}
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusTeapot {
		t.Errorf("cabeçalho forjado: %d", rec.Code)
	}
}

func TestBancoForaE503SemVazarOToken(t *testing.T) {
	r, _ := testRouter(t, fakeResolver{err: errors.New("banco fora")})
	status, body, _ := do(r, context.Background(), "GET", "/api/friends", "Bot "+botToken)
	if status != http.StatusServiceUnavailable || strings.Contains(body["error"].(string), "sb_") {
		t.Errorf("%d %v", status, body)
	}
}

func TestLimitePorCredencial(t *testing.T) {
	r, gate := testRouter(t, defaultResolver())
	now := time.Unix(1_900_000_000, 0)
	gate.limits.setClock(func() time.Time { return now })
	hit := func(channel string) (int, map[string]any, http.Header) {
		return do(r, context.Background(), "POST", "/api/channels/"+channel+"/messages", "Bot "+botToken)
	}
	for i := range sendsPerChannel {
		if status, _, _ := hit("c1"); status != 200 {
			t.Fatalf("mensagem %d: %d", i, status)
		}
	}
	status, body, header := hit("c1")
	if status != 429 || body["code"] != "rate_limited" || body["retry_after"] != float64(5) || header.Get("Retry-After") != "5" {
		t.Errorf("sexta no canal: %d %v %v", status, body, header)
	}
	if status, _, _ := hit("c2"); status != 200 {
		t.Errorf("outro canal: %d", status)
	}
	if status, _, _ := do(r, context.Background(), "POST", "/api/channels/c1/messages", "Bearer "+personToken); status != 200 {
		t.Errorf("outra credencial: %d", status)
	}
	now = now.Add(sendsWindow)
	if status, _, _ := hit("c1"); status != 200 {
		t.Errorf("depois da janela: %d", status)
	}
}

// Renovar o acesso de um programa ou criar outro token não zera o limite.
func TestLimiteSomaOsTokensDaPessoa(t *testing.T) {
	scopes := []string{apicredential.ScopeMessagesSend}
	second := "sp_outro-token-da-mesma-pessoa"
	resolver := defaultResolver()
	resolver.creds[personToken] = apicredential.Credential{ID: "a", Kind: authctx.Personal, UserID: "u1", Scopes: scopes}
	resolver.creds[second] = apicredential.Credential{ID: "b", Kind: authctx.Personal, UserID: "u1", Scopes: scopes}
	r, gate := testRouter(t, resolver)
	now := time.Unix(1_900_000_000, 0)
	gate.limits.setClock(func() time.Time { return now })
	last := 0
	for i := range sendsPerChannel + 1 {
		token := []string{personToken, second}[i%2]
		last, _, _ = do(r, context.Background(), "POST", "/api/channels/c1/messages", "Bearer "+token)
	}
	if last != 429 {
		t.Errorf("dois tokens da mesma pessoa passaram do limite: %d", last)
	}
}

func TestLimitePorSegundoEPorMinuto(t *testing.T) {
	r, gate := testRouter(t, defaultResolver())
	now := time.Unix(1_900_000_000, 0)
	gate.limits.setClock(func() time.Time { return now })
	get := func() int {
		status, _, _ := do(r, context.Background(), "GET", "/api/servers/s1", "Bot "+botToken)
		return status
	}
	total := 0
	for range perMinute / perSecond {
		for range perSecond {
			if get() == 200 {
				total++
			}
		}
		if total < perMinute && get() != 429 {
			t.Fatal("passou de 20 por segundo")
		}
		now = now.Add(time.Second)
	}
	if total != perMinute {
		t.Fatalf("%d pedidos aceitos; quer %d", total, perMinute)
	}
	if get() != 429 {
		t.Error("passou de 600 por minuto")
	}
}

func TestBotSoLeMensagensOndeFoiAceito(t *testing.T) {
	r, _ := testRouter(t, defaultResolver())
	for path, want := range map[string]int{
		"/api/channels/c-le/messages": 200, "/api/channels/c1/messages": 403, "/api/channels/erro/messages": 403,
		"/api/servers/s-le/messages/search": 200, "/api/servers/s1/messages/search": 403,
	} {
		status, body, _ := do(r, context.Background(), "GET", path, "Bot "+botToken)
		if status != want || (want == 403 && body["code"] != "reads_messages_off") {
			t.Errorf("%s = %d %v; quer %d", path, status, body, want)
		}
	}
	// Quem atende sabe se o bot lê ali (tópico, envio num canal).
	for path, want := range map[string]bool{"/api/topics/c-le": true, "/api/topics/c1": false} {
		if _, body, _ := do(r, context.Background(), "GET", path, "Bot "+botToken); body["reads"] != want {
			t.Errorf("%s: reads = %v; quer %v", path, body["reads"], want)
		}
	}
	if _, body, _ := do(r, context.Background(), "POST", "/api/channels/c1/messages", "Bearer "+personToken); body["reads"] != false {
		t.Errorf("a pessoa que não deu o escopo de ler: %v", body)
	}
}

// Encaminhar, fixar e votar devolvem a mensagem: mandar não basta, precisa poder ler.
func TestRotaQueMostraMensagemPedeOEscopoDeLer(t *testing.T) {
	send := []string{apicredential.ScopeMessagesSend}
	both := append(send, apicredential.ScopeMessagesRead)
	for _, key := range [][2]string{
		{"POST", "/api/channels/:channelId/messages/:messageId/forward"}, {"PUT", "/api/channels/:channelId/pins/:messageId"},
		{"POST", "/api/channels/:channelId/messages/:messageId/poll/end"}, {"PUT", "/api/conversations/:id/messages/:messageId/poll/votes"},
		{"POST", "/api/conversations/:id/messages/:messageId/forward"}, {"POST", "/api/conversations/:id/messages/:messageId/poll/end"},
	} {
		route, open := Lookup(key[0], key[1])
		person := apicredential.Credential{Kind: authctx.OAuth, Scopes: send}
		if refusal := decide(person, route, open); refusal["scope"] != apicredential.ScopeMessagesRead {
			t.Errorf("%v sem o escopo de ler = %v", key, refusal)
		}
		person.Scopes = both
		if refusal := decide(person, route, open); refusal != nil {
			t.Errorf("%v com os dois escopos = %v", key, refusal)
		}
	}
}
