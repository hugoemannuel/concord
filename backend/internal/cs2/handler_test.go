package cs2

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

func (s *stubSource) View(context.Context, string) (View, error) { return View{Enabled: true}, s.err }

func (s *stubSource) Link(_ context.Context, _ string, in LinkInput) (View, error) {
	s.last = in
	return View{Enabled: true, Linked: true, Nickname: in.Nickname}, s.err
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
	code, out := do(r, http.MethodGet, "/api/cs2/conta", "")
	for _, k := range []string{"enabled", "linked", "nickname"} {
		if _, ok := out[k]; !ok || code != 200 {
			t.Fatalf("GET %d sem %s: %v", code, k, out)
		}
	}
	if code, out := do(r, http.MethodPut, "/api/cs2/conta", `{"nickname":"s1mple"}`); code != 200 || out["linked"] != true || src.last.Nickname != "s1mple" {
		t.Fatalf("PUT = %d %v", code, out)
	}
	if code, _ := do(r, http.MethodDelete, "/api/cs2/conta", ""); code != 200 {
		t.Fatalf("DELETE = %d", code)
	}
	if code, out := do(r, http.MethodPut, "/api/cs2/conta", `{`); code != 400 || out["code"] != "invalid_nickname" {
		t.Fatalf("JSON quebrado = %d %v", code, out)
	}
}

func TestHandlerErros(t *testing.T) {
	cases := map[error]struct {
		status int
		code   string
	}{
		ErrInvalidNickname:                {400, "invalid_nickname"},
		ErrFaceitNotFound:                 {404, "faceit_not_found"},
		ErrDisabled:                       {503, "disabled"},
		ErrRateLimited:                    {429, "rate_limited"},
		ErrUnavailable:                    {503, "faceit_unavailable"},
		errors.New("banco fora: segredo"): {500, ""},
	}
	for err, want := range cases {
		r := newRouter(&stubSource{err: err})
		code, out := do(r, http.MethodPut, "/api/cs2/conta", `{"nickname":"s1mple"}`)
		if code != want.status || (want.code != "" && out["code"] != want.code) || strings.Contains(out["error"].(string), "segredo") {
			t.Fatalf("%v = %d %v", err, code, out)
		}
	}
}
