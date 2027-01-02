package httplog

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

func TestRedactQuery(t *testing.T) {
	cases := map[string]string{
		"/api/media/a1?token=segredo":           "/api/media/a1?token=REDACTED",
		"/ws?token=abc":                         "/ws?token=REDACTED",
		"/ws?ticket=abc&client=mobile":          "/ws?client=mobile&ticket=REDACTED",
		"/rtc/v1?access_token=lk&auto_sub=true": "/rtc/v1?access_token=REDACTED&auto_sub=true",
		"/api/channels/c1/messages?limit=50":    "/api/channels/c1/messages?limit=50",
		"/api/servers":                          "/api/servers",
		// A busca do painel do time aceita e-mail: não vai para o log (ADR 0097).
		"/api/admin/usuarios?q=ana%40ex.com&pagina=2":                "/api/admin/usuarios?pagina=2&q=REDACTED",
		"/api/admin/servidores?q=sala":                               "/api/admin/servidores?q=REDACTED",
		"/api/admin/auditoria?acao=usuario.suspender":                "/api/admin/auditoria?acao=usuario.suspender",
		"/api/users/search?q=ana":                                    "/api/users/search?q=ana",
		"/oauth/authorize?client_id=x&state=s3gr&code_challenge=abc": "/oauth/authorize?client_id=x&code_challenge=REDACTED&state=REDACTED",
		"/x?%zz=token": "/x",
	}
	for in, want := range cases {
		if got := RedactQuery(in); got != want {
			t.Fatalf("RedactQuery(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestFormatterNeverPrintsTheToken(t *testing.T) {
	line := Formatter(gin.LogFormatterParams{
		TimeStamp:  time.Now(),
		StatusCode: 200,
		Method:     "GET",
		Path:       "/api/media/a1?token=eyJhbGciOi.segredo",
		ClientIP:   "127.0.0.1",
	})
	if strings.Contains(line, "segredo") || !strings.Contains(line, "/api/media/a1?token=REDACTED") {
		t.Fatalf("linha de log = %q", line)
	}
}

// Quem anotou sobre quem não fica no log de acesso.
func TestRedactPathEscondeAPessoaAnotada(t *testing.T) {
	cases := map[string]string{
		"/api/users/7f0c/personal-note":     "/api/users/REDACTED/personal-note",
		"/api/users/7f0c/friend-nickname?x": "/api/users/REDACTED/friend-nickname",
		"/api/users/me/friend-nicknames":    "/api/users/me/friend-nicknames",
		"/api/users/7f0c/profile":           "/api/users/7f0c/profile",
		"/ws?token=abc":                     "/ws?token=REDACTED",
	}
	for in, want := range cases {
		if got := RedactPath(in); got != want {
			t.Errorf("RedactPath(%q) = %q, quer %q", in, got, want)
		}
	}
	line := Formatter(gin.LogFormatterParams{TimeStamp: time.Now(), StatusCode: 200, Method: "PUT", Path: "/api/users/7f0c/personal-note"})
	if strings.Contains(line, "7f0c") {
		t.Errorf("o id foi para o log: %s", line)
	}
}

// O token do webhook (e o da resposta a um comando) vai no caminho: nunca no log.
func TestRedactPathEscondeOTokenDoCaminho(t *testing.T) {
	cases := map[string]string{
		"/api/webhooks/id1/SEGREDO":                        "/api/webhooks/id1/REDACTED",
		"/api/webhooks/id1/SEGREDO/":                       "/api/webhooks/id1/REDACTED/",
		"/api/webhooks/id1/SEGREDO?wait=true&thread_id=t1": "/api/webhooks/id1/REDACTED?wait=true&thread_id=t1",
		"/api/webhooks/id1/SEGREDO/github":                 "/api/webhooks/id1/REDACTED/github",
		"/api/webhooks/id1/SEGREDO/messages/m1":            "/api/webhooks/id1/REDACTED/messages/m1",
		"//api//webhooks/id1/SEGREDO/slack":                "//api//webhooks/id1/REDACTED/slack",
		"/api/interactions/id1/SEGREDO/callback":           "/api/interactions/id1/REDACTED/callback",
		"/api/interactions/id1/SEGREDO/messages/@original": "/api/interactions/id1/REDACTED/messages/@original",
		"/api/webhooks/id1":                                "/api/webhooks/id1",
		"/api/webhooks/id1/token":                          "/api/webhooks/id1/token",
		"/api/webhooks/id1/avatar":                         "/api/webhooks/id1/avatar",
		"/api/servers/s1/webhooks":                         "/api/servers/s1/webhooks",
	}
	for in, want := range cases {
		if got := RedactPath(in); got != want {
			t.Errorf("RedactPath(%q) = %q, quer %q", in, got, want)
		}
	}
	line := Formatter(gin.LogFormatterParams{TimeStamp: time.Now(), StatusCode: 204, Method: "POST", Path: "/api/webhooks/id1/SEGREDO?wait=true"})
	if strings.Contains(line, "SEGREDO") {
		t.Errorf("o token foi para o log: %s", line)
	}
}

func TestLogSemATelemetriaQueDeuCerto(t *testing.T) {
	gin.SetMode(gin.TestMode)
	var out bytes.Buffer
	e := gin.New()
	e.Use(gin.LoggerWithConfig(gin.LoggerConfig{Output: &out, Formatter: Formatter, Skip: SkipTelemetry}))
	e.POST("/api/obs/telemetry", func(c *gin.Context) { c.Status(http.StatusNoContent) })
	e.POST("/api/obs/render", func(c *gin.Context) { c.Status(http.StatusInternalServerError) })
	e.GET("/api/obs/lives", func(c *gin.Context) { c.Status(http.StatusOK) })
	for _, r := range [][2]string{{"POST", "/api/obs/telemetry"}, {"POST", "/api/obs/render"}, {"GET", "/api/obs/lives"}} {
		e.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(r[0], r[1], nil))
	}
	log := out.String()
	if strings.Contains(log, "/api/obs/telemetry") || !strings.Contains(log, "/api/obs/render") || !strings.Contains(log, "/api/obs/lives") {
		t.Errorf("log = %q; quer só a falha e a leitura", log)
	}
}
