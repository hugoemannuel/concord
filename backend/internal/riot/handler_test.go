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

func newRouter(src source) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(src), func(c *gin.Context) { c.Set("userID", "u1"); c.Next() })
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
