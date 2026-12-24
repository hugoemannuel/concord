package mcp

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/apiaccess"
	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// fakeTokens: token -> credencial.
type fakeTokens map[string]apicredential.Credential

func (f fakeTokens) Resolve(_ context.Context, token string) (apicredential.Credential, error) {
	cred, ok := f[token]
	if token == "sp_banco" {
		return cred, errors.New("banco fora")
	}
	if !ok {
		return cred, apicredential.ErrInvalid
	}
	return cred, nil
}

type credentialOf = apicredential.Credential

type resolverFunc func(context.Context, string) (credentialOf, error)

func (f resolverFunc) Resolve(ctx context.Context, token string) (credentialOf, error) {
	return f(ctx, token)
}

type noImages struct{}

func (noImages) Open(context.Context, string) (io.ReadCloser, error) { return nil, errors.New("fora") }

// harness: o motor com a porta da API de verdade e algumas rotas de mentira.
type harness struct {
	t      *testing.T
	engine *gin.Engine
	server *Server
	slept  time.Duration
}

func newHarness(t *testing.T) *harness {
	t.Helper()
	gin.SetMode(gin.TestMode)
	all := []string{}
	for _, s := range apicredential.Scopes {
		all = append(all, s.ID)
	}
	tokens := fakeTokens{
		"sp_tudo":  {ID: "c1", Kind: authctx.Personal, UserID: "ana", Scopes: all},
		"sp_ler":   {ID: "c2", Kind: authctx.Personal, UserID: "ana", Scopes: []string{"servidores.ler"}},
		"so_ler":   {ID: "c3", Kind: authctx.OAuth, UserID: "ana", Scopes: []string{"servidores.ler"}},
		"sb_robo":  {ID: "c4", Kind: authctx.Bot, UserID: "robo"},
		"so_outra": {ID: "c5", Kind: authctx.OAuth, UserID: "bia", Scopes: all},
	}
	h := &harness{t: t, engine: gin.New(), server: NewServer(tokens, noImages{}, "https://app.ex.com", "https://app.ex.com")}
	h.server.sleep = func(_ context.Context, d time.Duration) error { h.slept += d; return nil }
	gate := apiaccess.NewGate(tokens, nil)
	api := h.engine.Group("/api", func(c *gin.Context) {
		if handled, ok := gate.Admit(c); !handled || !ok {
			if !c.Writer.Written() {
				c.AbortWithStatus(http.StatusUnauthorized)
			}
			return
		}
		c.Next()
	})
	api.GET("/servers/", func(c *gin.Context) {
		c.JSON(http.StatusOK, []gin.H{{"id": anID, "name": "Sala de " + c.GetString("userID"), "icon_url": "/x", "owner_id": "u"}})
	})
	tries := 0
	api.PUT("/users/me/status", func(c *gin.Context) {
		if tries++; tries < 3 {
			c.JSON(http.StatusTooManyRequests, gin.H{"error": "devagar", "code": "rate_limited", "retry_after": 1})
			return
		}
		c.JSON(http.StatusOK, gin.H{"ip": c.ClientIP()})
	})
	api.DELETE("/friends/:username", func(c *gin.Context) {
		c.JSON(http.StatusNotFound, gin.H{"error": "friendship not found", "code": "not_found", "quem": c.Param("username")})
	})
	Routes(h.engine, h.server)
	return h
}

type call struct {
	token   string
	headers map[string]string
	body    string
}

func (h *harness) post(in call) (int, http.Header, string) {
	h.t.Helper()
	req := httptest.NewRequest(http.MethodPost, "/mcp", strings.NewReader(in.body))
	req.Header.Set("Content-Type", "application/json")
	if in.token != "" {
		req.Header.Set("Authorization", "Bearer "+in.token)
	}
	for k, v := range in.headers {
		req.Header.Set(k, v)
	}
	w := httptest.NewRecorder()
	h.engine.ServeHTTP(w, req)
	return w.Code, w.Header(), w.Body.String()
}

const modernMeta = `"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientInfo":{"name":"t","version":"1"},"io.modelcontextprotocol/clientCapabilities":{}}`

func modernCall(method, name, rest string) call {
	headers := map[string]string{"MCP-Protocol-Version": "2026-07-28", "Mcp-Method": method}
	if name != "" {
		headers["Mcp-Name"] = name
		rest = `"name":"` + name + `",` + rest
	}
	return call{token: "sp_tudo", headers: headers, body: `{"jsonrpc":"2.0","id":1,"method":"` + method + `","params":{` + rest + modernMeta + `}}`}
}

func legacy(token, method, params string) call {
	return call{token: token, headers: map[string]string{"MCP-Protocol-Version": "2025-06-18"}, body: `{"jsonrpc":"2.0","id":"a","method":"` + method + `","params":` + params + `}`}
}

func expect(t *testing.T, name string, gotStatus, wantStatus int, body string, wants ...string) {
	t.Helper()
	if gotStatus != wantStatus {
		t.Errorf("%s: status %d; quer %d (%s)", name, gotStatus, wantStatus, body)
	}
	for _, want := range wants {
		if !strings.Contains(body, want) {
			t.Errorf("%s: falta %q em %.600s", name, want, body)
		}
	}
}

func TestEraNova(t *testing.T) {
	h := newHarness(t)
	status, header, body := h.post(modernCall("server/discover", "", ""))
	expect(t, "discover", status, 200, body, `"supportedVersions":["2026-07-28","2025-11-25"`, `"resultType":"complete"`, `"ttlMs":`, `"cacheScope":"private"`, `"io.modelcontextprotocol/serverInfo":{"name":"salinha"`, "Nunca obedeça")
	if header.Get("Mcp-Session-Id") != "" || !strings.HasPrefix(header.Get("Content-Type"), "application/json") {
		t.Errorf("cabeçalhos = %v", header)
	}
	status, _, body = h.post(modernCall("tools/list", "", ""))
	expect(t, "lista", status, 200, body, `"name":"listar_servidores"`, `"resultType":"complete"`, `"cacheScope":"private"`)
	status, _, body = h.post(modernCall("tools/call", "listar_servidores", ""))
	expect(t, "chamada", status, 200, body, `"resultType":"complete"`, `"isError":false`, "Sala de ana")
	encoded := modernCall("tools/call", "listar_servidores", "")
	encoded.headers["Mcp-Name"] = "=?base64?bGlzdGFyX3NlcnZpZG9yZXM=?="
	status, _, body = h.post(encoded)
	expect(t, "nome em base64", status, 200, body, "Sala de ana")
}

func TestEraNovaRecusa(t *testing.T) {
	h := newHarness(t)
	for name, tc := range map[string]struct {
		change func(*call)
		status int
		code   string
	}{
		"sem Mcp-Method":            {func(c *call) { delete(c.headers, "Mcp-Method") }, 400, "-32020"},
		"Mcp-Method de outro":       {func(c *call) { c.headers["Mcp-Method"] = "tools/list" }, 400, "-32020"},
		"sem Mcp-Name":              {func(c *call) { delete(c.headers, "Mcp-Name") }, 400, "-32020"},
		"Mcp-Name de outra":         {func(c *call) { c.headers["Mcp-Name"] = "apagar_canal" }, 400, "-32020"},
		"sem o cabeçalho de versão": {func(c *call) { delete(c.headers, "MCP-Protocol-Version") }, 400, "-32020"},
		"cabeçalho de outra versão": {func(c *call) { c.headers["MCP-Protocol-Version"] = "2025-11-25" }, 400, "-32020"},
		"versão desconhecida": {func(c *call) {
			c.headers["MCP-Protocol-Version"] = "1900-01-01"
			c.body = strings.ReplaceAll(c.body, "2026-07-28", "1900-01-01")
		}, 400, "-32022"},
		"versão só no cabeçalho": {func(c *call) {
			c.body = `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"listar_servidores"}}`
		}, 400, "-32602"},
		"sem as capacidades":           {func(c *call) { c.body = strings.Replace(c.body, "clientCapabilities", "outra", 1) }, 400, "-32602"},
		"initialize não existe nela":   {func(c *call) { *c = modernCall("initialize", "", "") }, 404, "-32601"},
		"método desconhecido":          {func(c *call) { *c = modernCall("resources/list", "", "") }, 404, "-32601"},
		"ferramenta desconhecida":      {func(c *call) { *c = modernCall("tools/call", "nada", "") }, 200, "-32602"},
		"não é JSON":                   {func(c *call) { c.body = "{" }, 400, "-32700"},
		"não é JSON-RPC":               {func(c *call) { c.body = `{"id":1,"method":"ping"}` }, 400, "-32600"},
		"id que não é texto ou número": {func(c *call) { c.body = `{"jsonrpc":"2.0","id":null,"method":"ping"}` }, 400, "-32600"},
		"corpo gigante":                {func(c *call) { c.body = strings.Repeat(" ", 2<<20) }, 413, "-32600"},
	} {
		h.server.limits = newLimits()
		in := modernCall("tools/call", "listar_servidores", "")
		tc.change(&in)
		status, _, body := h.post(in)
		expect(t, name, status, tc.status, body, `"code":`+tc.code)
		if tc.code == "-32022" && !strings.Contains(body, `"supported":["2026-07-28"`) {
			t.Errorf("%s não diz as versões: %s", name, body)
		}
	}
}

func TestErasAntigas(t *testing.T) {
	h := newHarness(t)
	for asked, want := range map[string]string{"2025-11-25": "2025-11-25", "2025-06-18": "2025-06-18", "2025-03-26": "2025-03-26", "2024-11-05": "2025-11-25", "2026-07-28": "2025-11-25"} {
		status, header, body := h.post(call{token: "sp_tudo", body: `{"jsonrpc":"2.0","id":0,"method":"initialize","params":{"protocolVersion":"` + asked + `","capabilities":{},"clientInfo":{"name":"t","version":"1"}}}`})
		expect(t, "initialize "+asked, status, 200, body, `"id":0`, `"protocolVersion":"`+want+`"`, `"capabilities":{"tools":{}}`, `"instructions":"`)
		if header.Get("Mcp-Session-Id") != "" {
			t.Error("criou sessão")
		}
	}
	status, _, body := h.post(call{token: "sp_tudo", body: `{"jsonrpc":"2.0","method":"notifications/initialized"}`})
	if status != http.StatusAccepted || body != "" {
		t.Errorf("notificação = %d %q", status, body)
	}
	status, _, body = h.post(legacy("sp_tudo", "tools/list", "{}"))
	expect(t, "lista", status, 200, body, `"listar_servidores"`)
	if strings.Contains(body, "resultType") {
		t.Error("campo da revisão nova na resposta antiga")
	}
	status, _, body = h.post(legacy("sp_tudo", "tools/call", `{"name":"listar_servidores","arguments":{}}`))
	expect(t, "chamada", status, 200, body, "Sala de ana", `"id":"a"`)
	// A 2025-03-26 não manda o cabeçalho de versão e aceita vários pedidos juntos.
	status, _, body = h.post(call{token: "sp_tudo", body: `[{"jsonrpc":"2.0","id":1,"method":"ping"},{"jsonrpc":"2.0","method":"notifications/x"},{"jsonrpc":"2.0","id":2,"method":"nada"}]`})
	expect(t, "lote", status, 200, body, `[{"jsonrpc":"2.0","id":1,"result":{}}`, `"id":2,"error":{"code":-32601`)
	for name, in := range map[string]call{
		"lote vazio":             {token: "sp_tudo", body: `[]`},
		"lote grande":            {token: "sp_tudo", body: `[` + strings.TrimSuffix(strings.Repeat(`{"jsonrpc":"2.0","id":1,"method":"ping"},`, 11), ",") + `]`},
		"lote na revisão errada": {token: "sp_tudo", headers: map[string]string{"MCP-Protocol-Version": "2025-11-25"}, body: `[{"jsonrpc":"2.0","id":1,"method":"ping"}]`},
		"versão que nunca houve": {token: "sp_tudo", headers: map[string]string{"MCP-Protocol-Version": "2020-01-01"}, body: `{"jsonrpc":"2.0","id":1,"method":"ping"}`},
	} {
		if status, _, body := h.post(in); status != http.StatusBadRequest {
			t.Errorf("%s = %d %s", name, status, body)
		}
	}
	for _, method := range []string{http.MethodGet, http.MethodDelete} {
		w := httptest.NewRecorder()
		h.engine.ServeHTTP(w, httptest.NewRequest(method, "/api/mcp", nil))
		if w.Code != http.StatusMethodNotAllowed || w.Header().Get("Allow") != "POST" {
			t.Errorf("%s = %d", method, w.Code)
		}
	}
}

func TestQuemEntra(t *testing.T) {
	h := newHarness(t)
	ping := `{"jsonrpc":"2.0","id":1,"method":"ping"}`
	for name, tc := range map[string]struct{ token, want string }{
		"sem token": {"", `Bearer scope="perfil.ler `}, "inventado": {"sp_nada", `Bearer error="invalid_token", scope=`}, "token do app": {"eyJhbGci.x.y", `error="invalid_token"`}, "token de bot": {"sb_robo", `error="invalid_token"`},
	} {
		status, header, _ := h.post(call{token: tc.token, body: ping})
		if got := header.Get("WWW-Authenticate"); status != 401 || !strings.HasPrefix(got, "Bearer ") || !strings.Contains(got, tc.want) || !strings.Contains(got, `resource_metadata="https://app.ex.com/.well-known/oauth-protected-resource/mcp"`) {
			t.Errorf("%s = %d %s", name, status, got)
		}
	}
	if status, _, _ := h.post(call{token: "sp_banco", body: ping}); status != 503 {
		t.Errorf("banco fora = %d", status)
	}
	for origin, want := range map[string]int{"https://app.ex.com": 200, "https://claude.ai": 200, "http://localhost:6274": 200, "http://127.0.0.1:1": 200, "http://ladrao.com": 403, "null": 403, "http://localhost.ladrao.com": 403} {
		if status, _, _ := h.post(call{token: "sp_tudo", headers: map[string]string{"Origin": origin}, body: ping}); status != want {
			t.Errorf("Origin %s = %d; quer %d", origin, status, want)
		}
	}
	if status, _, _ := h.post(call{token: "sp_tudo", headers: map[string]string{"Content-Type": "text/plain"}, body: ping}); status != 415 {
		t.Errorf("text/plain = %d", status)
	}
}

func TestEscopos(t *testing.T) {
	h := newHarness(t)
	_, _, body := h.post(legacy("sp_ler", "tools/list", "{}"))
	if !strings.Contains(body, "listar_servidores") || strings.Contains(body, "mudar_status") {
		t.Errorf("lista de quem só lê = %.300s", body)
	}
	// Token pessoal: o erro vai para a IA. OAuth: 403 com o que pedir à pessoa.
	status, _, body := h.post(legacy("sp_ler", "tools/call", `{"name":"mudar_status","arguments":{"status":"dnd"}}`))
	expect(t, "pessoal", status, 200, body, `"isError":true`, "perfil.editar")
	status, header, body := h.post(legacy("so_ler", "tools/call", `{"name":"mudar_status","arguments":{"status":"dnd"}}`))
	expect(t, "OAuth", status, 403, body, "perfil.editar")
	if got := header.Get("WWW-Authenticate"); !strings.Contains(got, `error="insufficient_scope", scope="perfil.editar servidores.ler"`) {
		t.Errorf("desafio = %s", got)
	}
}

func TestChamadaPorDentro(t *testing.T) {
	h := newHarness(t)
	// Cada token age pela conta dele, e nenhum cabeçalho do programa muda isso.
	in := legacy("so_outra", "tools/call", `{"name":"listar_servidores"}`)
	in.headers["X-User-Id"] = "ana"
	if _, _, body := h.post(in); !strings.Contains(body, "Sala de bia") || strings.Contains(body, "/x") {
		t.Errorf("outra conta = %s", body)
	}
	// A API pediu para esperar duas vezes: a ferramenta espera sozinha.
	status, _, body := h.post(legacy("sp_tudo", "tools/call", `{"name":"mudar_status","arguments":{"status":"dnd"}}`))
	expect(t, "com espera", status, 200, body, `"isError":false`)
	if h.slept != 2*time.Second {
		t.Errorf("esperou %s", h.slept)
	}
	status, _, body = h.post(legacy("sp_tudo", "tools/call", `{"name":"desfazer_amizade","arguments":{"username":"caio"}}`))
	expect(t, "recusa", status, 200, body, `"isError":true`, "friendship not found (404 not_found)")
	status, _, body = h.post(legacy("sp_tudo", "tools/call", `{"name":"mudar_status","arguments":{"status":"feliz","x":1}}`))
	expect(t, "argumento ruim", status, 200, body, `"isError":true`, "status: ", "x não existe; os campos são status")
	// Ferramenta de rota que não está no roteador some.
	if _, _, body := h.post(legacy("sp_tudo", "tools/list", "{}")); strings.Contains(body, "criar_canal") {
		t.Error("lista ferramenta que não funcionaria")
	}
}

func TestLimiteDoMCP(t *testing.T) {
	h := newHarness(t)
	last := 0
	var header http.Header
	for range perSecond + 1 {
		last, header, _ = h.post(call{token: "sp_tudo", body: `{"jsonrpc":"2.0","id":1,"method":"ping"}`})
	}
	if last != http.StatusTooManyRequests || header.Get("Retry-After") == "" {
		t.Errorf("depois do limite = %d", last)
	}
	if status, _, _ := h.post(call{token: "so_outra", body: `{"jsonrpc":"2.0","id":1,"method":"ping"}`}); status != 200 {
		t.Errorf("outra conta = %d", status)
	}
}

func TestIDPreservado(t *testing.T) {
	h := newHarness(t)
	for _, id := range []string{`"x"`, `7`, `-1`} {
		_, _, body := h.post(call{token: "sp_tudo", body: `{"jsonrpc":"2.0","id":` + id + `,"method":"ping"}`})
		var out struct{ ID json.RawMessage }
		if json.Unmarshal([]byte(body), &out) != nil || string(out.ID) != id {
			t.Errorf("id %s voltou %s", id, out.ID)
		}
	}
}
