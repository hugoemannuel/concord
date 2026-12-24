package moderacao

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

const denID = "11111111-1111-4111-8111-111111111111"

func chama(m *mundo, method, path, body string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	auth := func(c *gin.Context) { c.Set("userID", "ana") }
	Routes(r.Group("/api"), NewHandler(m.service()), auth, func(*gin.Context) {})
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, httptest.NewRequest(method, "/api"+path, strings.NewReader(body)))
	return rec
}

func TestRotasRespondemOQueATelaEspera(t *testing.T) {
	den := "/salinha/reports/" + denID
	for _, c := range []struct {
		nome, method, path, body string
		prepara                  func(*mundo)
		status                   int
		contem                   string
	}{
		{"caso", "GET", den + "/case", "", nil, 200, `"servers":[]`},
		{"id torto", "GET", "/salinha/reports/abc/case", "", nil, 404, "not_found"},
		{"json torto", "POST", den + "/ban", "{", nil, 400, "invalid_input"},
		{"protegida", "POST", den + "/suspend", `{"days":1,"reason":"x"}`, func(m *mundo) { m.team = true }, 409, "protected_account"},
		{"suspende", "POST", den + "/suspend", `{"days":1,"reason":"x"}`, nil, 204, ""},
		{"limpa", "POST", den + "/clean", `{"items":["bio"]}`, nil, 204, ""},
		{"sem punição", "POST", den + "/reactivate", "", nil, 409, "not_punished"},
		{"reabre", "POST", den + "/reopen", "", nil, 204, ""},
		{"falha interna", "POST", den + "/notices", `{"rule":"odio","days":1,"text":"x"}`, func(m *mundo) { m.dmErr = errors.New("segredo do banco") }, 500, "não foi possível"},
		{"aviso de outro", "GET", "/moderation-notices/" + denID, "", nil, 404, "not_found"},
		{"explica", "POST", "/moderation-notices/" + denID + "/explanation", `{"text":"oi"}`, func(m *mundo) {
			m.notices[denID] = Notice{ID: denID, UserID: "ana", Open: true, Latest: true}
		}, 200, `"can_explain":false`},
	} {
		m := novoMundo()
		if c.prepara != nil {
			c.prepara(m)
		}
		rec := chama(m, c.method, c.path, c.body)
		if rec.Code != c.status || !strings.Contains(rec.Body.String(), c.contem) || strings.Contains(rec.Body.String(), "segredo") {
			t.Errorf("%s: %d %s", c.nome, rec.Code, rec.Body)
		}
	}
}

func TestLinkDoAvisoUsaOEnderecoDoApp(t *testing.T) {
	r := httptest.NewRequest(http.MethodPost, "http://salinha.app/x", nil)
	if got := requestOrigin(r); got != "http://salinha.app" {
		t.Fatal(got)
	}
	r.Header.Set("X-Forwarded-Proto", "https")
	if got := requestOrigin(r); got != "https://salinha.app" {
		t.Fatal(got)
	}
}

func TestRunLiberaNoBootEParaComOApp(t *testing.T) {
	m := novoMundo()
	p := Punishment{ID: "p", UserID: "ana"}
	m.expired, m.active = []Punishment{p}, &p
	c, cancel := context.WithCancel(context.Background())
	cancel()
	done := make(chan struct{})
	go func() { m.service().Run(c); close(done) }()
	select {
	case <-done:
	case <-time.After(5 * time.Second):
		t.Fatal("não parou")
	}
	if m.reactive != 1 {
		t.Fatal("não liberou ao subir")
	}
}
