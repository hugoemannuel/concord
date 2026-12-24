package interaction

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"net/http/httputil"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

func (w *world) serve() func(who, method, path, body string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(w.Service), func(c *gin.Context) {
		who := c.GetHeader("X-Quem")
		c.Set(authctx.UserIDKey, who)
		if who == "robo" {
			authctx.SetCredential(c, authctx.Credential{Kind: authctx.Bot})
		}
	})
	return func(who, method, path, body string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, "/api"+path, strings.NewReader(body))
		req.Header.Set("X-Quem", who)
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		return rec
	}
}

func TestRotasDoApp(t *testing.T) {
	w := newWorld(t)
	call := w.serve()
	tests := []struct {
		name, who, body string
		status          int
		want            string
	}{
		{"certo", "ana", `{"type":"command","bot_id":"robo","command":"ola"}`, 202, `{"interaction_id":"`},
		{"bot não usa comando de bot", "robo", `{"type":"command","bot_id":"robo","command":"ola"}`, 403, `"code":"session_only"`},
		{"JSON ruim", "dono", `{`, 400, `"code":"invalid_request"`},
		{"opção errada", "dono", `{"type":"command","bot_id":"robo","command":"ola","options":{"nome":3}}`, 400, `{"code":"invalid_option","error":"Escreva um texto.","option":"nome"}`},
		{"comando que sumiu", "dono", `{"type":"command","bot_id":"robo","command":"x"}`, 404, `{"code":"command_not_found","error":"Este comando não existe mais."}`},
		{"efêmera vencida", "dono", `{"type":"component","message_id":"x","interaction_id":"y"}`, 410, `"code":"interaction_expired"`},
		{"quem não escreve", "bia", `{"type":"command","bot_id":"robo","command":"ola"}`, 403, `"code":"missing_permission"`},
		{"quem não vê", "estranho", `{"type":"command"}`, 404, `"code":"channel_not_found"`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if rec := call(tt.who, http.MethodPost, "/channels/geral/interactions", tt.body); rec.Code != tt.status || !strings.Contains(rec.Body.String(), tt.want) {
				t.Errorf("= %d %s", rec.Code, rec.Body)
			}
		})
	}
	if len(w.toBot) != 1 {
		t.Errorf("chegaram %d eventos ao bot", len(w.toBot))
	}
	for range opensPerWindow {
		call("carla", http.MethodPost, "/channels/geral/interactions", `{}`)
	}
	if rec := call("carla", http.MethodPost, "/channels/geral/interactions", `{}`); rec.Code != 429 {
		t.Errorf("em laço = %d", rec.Code)
	}
}

func TestRotasDoBot(t *testing.T) {
	w := newWorld(t)
	call := w.serve()
	ev := w.ola()
	base := "/interactions/" + ev.ID + "/" + ev.Token
	steps := []struct {
		name, method, path, body string
		status                   int
		want                     string
	}{
		{"token errado", "POST", "/interactions/" + ev.ID + "/x/callback", `{"type":"reply"}`, 404, `"code":"interaction_not_found"`},
		{"corpo ruim", "POST", base + "/callback", `[]`, 400, `"code":"invalid_body"`},
		{"tipo ruim", "POST", base + "/callback", `{"type":"x"}`, 400, `"code":"invalid_type"`},
		{"mensagem ruim", "POST", base + "/callback", `{"type":"reply","data":{"embeds":[{"color":"x"}]}}`, 400, `"path":"embeds[0].color"`},
		{"seguinte antes da resposta", "POST", base + "/messages", `{"content":"x"}`, 404, `"code":"message_not_found"`},
		{"resposta", "POST", base + "/callback", `{"type":"reply","data":{"content":"oi"}}`, 200, `{"message":{"id":"m1"`},
		{"de novo", "POST", base + "/callback", `{"type":"reply","data":{"content":"oi"}}`, 409, `"code":"already_answered"`},
		{"seguinte ruim", "POST", base + "/messages", `3`, 400, `"code":"invalid_body"`},
		{"edição ruim", "PATCH", base + "/messages/@original", `3`, 400, `"code":"invalid_body"`},
		{"edição", "PATCH", base + "/messages/@original", `{"content":"tchau"}`, 200, `"content":"tchau"`},
		{"seguinte", "POST", base + "/messages", `{"content":"mais","ephemeral":true}`, 200, `"ephemeral":true`},
		{"apagar", "DELETE", base + "/messages/@original", ``, 204, ``},
		{"apagar de novo", "DELETE", base + "/messages/@original", ``, 404, `"code":"message_not_found"`},
		{"em laço", "POST", base + "/messages", `{"content":"mais"}`, 429, `"retry_after":`},
	}
	for _, tt := range steps {
		if rec := call("", tt.method, tt.path, tt.body); rec.Code != tt.status || !strings.Contains(rec.Body.String(), tt.want) {
			t.Errorf("%s = %d %s", tt.name, rec.Code, rec.Body)
		}
	}
}

func TestRespondBotErros(t *testing.T) {
	for err, want := range map[error]string{
		message.ErrNoRoomAccess: "missing_permission", message.ErrBlocked: "cannot_message", errors.New("banco"): "internal",
	} {
		rec := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(rec)
		respondBot(c, nil, err)
		if !strings.Contains(rec.Body.String(), `"code":"`+want+`"`) {
			t.Errorf("%v = %s", err, rec.Body)
		}
	}
}

func TestOTokenSaiDoPedido(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.POST("/api/interactions/:id/:token/callback", hideToken, func(c *gin.Context) {
		dump, _ := httputil.DumpRequest(c.Request, false)
		if strings.Contains(string(dump)+c.Param("token"), "SEGREDO") || c.GetString(tokenKey) != "SEGREDO" {
			t.Errorf("pedido = %s", dump)
		}
	})
	r.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("POST", "/api/interactions/i1/SEGREDO/callback", nil))
}
