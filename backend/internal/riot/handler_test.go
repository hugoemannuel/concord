package riot

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

type stubSource struct {
	err  error
	last LinkInput
}

func (s *stubSource) View(context.Context, string) (View, error) {
	return View{Enabled: true, Platform: "br1", Platforms: Platforms()}, s.err
}

func (s *stubSource) Link(_ context.Context, _ string, in LinkInput) (View, error) {
	s.last = in
	return View{Enabled: true, Linked: true, RiotID: in.RiotID, Platform: in.Platform}, s.err
}

func (s *stubSource) Unlink(context.Context, string) (View, error) { return View{Enabled: true}, s.err }

func newRouter(src source) *gin.Engine { return newRouterAs(src, "u1") }

// newRouterAs: as rotas com user logado.
func newRouterAs(src source, user string) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(src), func(c *gin.Context) { c.Set("userID", user); c.Next() })
	return r
}

func do(r *gin.Engine, method, path, body string) (int, map[string]any) {
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(method, path, strings.NewReader(body)))
	var out map[string]any
	json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

func TestHandlerRotasEContrato(t *testing.T) {
	src := &stubSource{}
	r := newRouter(src)
	code, out := do(r, http.MethodGet, "/api/riot/conta", "")
	for _, k := range []string{"enabled", "linked", "riot_id", "platform", "platforms"} {
		if _, ok := out[k]; !ok || code != 200 {
			t.Fatalf("GET sem %q: %d %v", k, code, out)
		}
	}
	code, out = do(r, http.MethodPut, "/api/riot/conta", `{"riot_id":"Mugis#BR1","platform":"br1"}`)
	if code != 200 || out["riot_id"] != "Mugis#BR1" || src.last.Platform != "br1" {
		t.Fatalf("PUT = %d %v", code, out)
	}
	if code, _ := do(r, http.MethodDelete, "/api/riot/conta", ""); code != 200 {
		t.Fatalf("DELETE = %d", code)
	}
	if code, out := do(r, http.MethodPut, "/api/riot/conta", `{nada`); code != 400 || out["code"] != "invalid_riot_id" {
		t.Fatalf("JSON ruim = %d %v", code, out)
	}
}

// Vincular consulta a Riot: além do limite por IP, no máximo 5 por minuto
// por pessoa (a conta logada).
func TestHandlerVincularLimitePorPessoa(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(&stubSource{}), func(c *gin.Context) { c.Set("userID", c.GetHeader("X-User")); c.Next() })
	put := func(user string) int {
		w := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodPut, "/api/riot/conta", strings.NewReader(`{"riot_id":"Mugis#BR1"}`))
		req.Header.Set("X-User", user)
		r.ServeHTTP(w, req)
		if w.Code == http.StatusTooManyRequests && w.Header().Get("Retry-After") == "" {
			t.Fatal("429 sem Retry-After")
		}
		return w.Code
	}
	for i := 0; i < 5; i++ {
		if code := put("u1"); code != 200 {
			t.Fatalf("pedido %d = %d", i+1, code)
		}
	}
	if code := put("u1"); code != http.StatusTooManyRequests {
		t.Fatalf("6º pedido = %d", code)
	}
	if code := put("u2"); code != 200 {
		t.Fatalf("outra pessoa = %d", code)
	}
}

func TestHandlerErros(t *testing.T) {
	cases := []struct {
		err    error
		status int
		code   string
	}{
		{ErrInvalidRiotID, 400, "invalid_riot_id"},
		{ErrRiotNotFound, 404, "riot_not_found"},
		{ErrDisabled, 503, "disabled"},
		{ErrRateLimited, 429, "rate_limited"},
		{errors.New("banco fora"), 500, ""},
	}
	for _, c := range cases {
		code, out := do(newRouter(&stubSource{err: c.err}), http.MethodPut, "/api/riot/conta", `{"riot_id":"Mugis#BR1"}`)
		if code != c.status || (c.code != "" && out["code"] != c.code) || out["error"] == "" {
			t.Errorf("%v = %d %v", c.err, code, out)
		}
		if c.status == 500 && strings.Contains(out["error"].(string), "banco") {
			t.Errorf("500 vazou o detalhe: %v", out)
		}
	}
}
