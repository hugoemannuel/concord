package namevote

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

type fakeSource struct {
	err     error
	gotName string
	gotID   string
	gotLink string
}

func (f *fakeSource) View(context.Context, string) (View, error) { return View{}, f.err }
func (f *fakeSource) Suggest(_ context.Context, _, raw string) (SuggestResult, error) {
	f.gotName = raw
	return SuggestResult{Outcome: OutcomeAdded, OptionID: "s1"}, f.err
}
func (f *fakeSource) Vote(_ context.Context, _, id string) (View, error) {
	f.gotID = id
	return View{}, f.err
}
func (f *fakeSource) Unvote(context.Context, string) (View, error) { return View{}, f.err }
func (f *fakeSource) Remove(_ context.Context, _, id string) (View, error) {
	f.gotID = id
	return View{}, f.err
}

func (f *fakeSource) Invite(_ context.Context, _, link string) (bool, error) {
	f.gotLink = link
	return true, f.err
}

func serve(src *fakeSource, method, path, body string) *httptest.ResponseRecorder {
	return serveWith(src, method, path, func(r *http.Request) {
		if body != "" {
			r.Body = io.NopCloser(strings.NewReader(body))
		}
	})
}

func serveWith(src *fakeSource, method, path string, edit func(*http.Request)) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	auth := func(c *gin.Context) { c.Set("userID", "u1") }
	Routes(r.Group("/api"), NewHandler(src), auth)
	w := httptest.NewRecorder()
	req := httptest.NewRequest(method, path, strings.NewReader(""))
	req.Header.Set("Content-Type", "application/json")
	edit(req)
	r.ServeHTTP(w, req)
	return w
}

func code(t *testing.T, w *httptest.ResponseRecorder) string {
	t.Helper()
	var out struct{ Code string }
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return out.Code
}

func TestHandlerSuggestCriado(t *testing.T) {
	src := &fakeSource{}
	w := serve(src, http.MethodPost, "/api/name-vote/suggestions", `{"name":"Resenha"}`)
	if w.Code != http.StatusCreated || src.gotName != "Resenha" || !strings.Contains(w.Body.String(), `"outcome":"added"`) {
		t.Fatalf("%d %s", w.Code, w.Body)
	}
}

func TestHandlerVotoPassaOID(t *testing.T) {
	src := &fakeSource{}
	w := serve(src, http.MethodPut, "/api/name-vote/vote", `{"suggestion_id":"s9"}`)
	if w.Code != http.StatusOK || src.gotID != "s9" {
		t.Fatalf("%d %s", w.Code, w.Body)
	}
	if w := serve(src, http.MethodDelete, "/api/name-vote/suggestions/s7", ""); w.Code != http.StatusOK || src.gotID != "s7" {
		t.Fatalf("remove %d", w.Code)
	}
	if w := serve(src, http.MethodDelete, "/api/name-vote/vote", ""); w.Code != http.StatusOK {
		t.Fatalf("unvote %d", w.Code)
	}
}

func TestHandlerCorpoInvalido(t *testing.T) {
	if w := serve(&fakeSource{}, http.MethodPut, "/api/name-vote/vote", `{}`); w.Code != http.StatusBadRequest {
		t.Fatalf("%d", w.Code)
	}
	if w := serve(&fakeSource{}, http.MethodPost, "/api/name-vote/suggestions", `x`); w.Code != http.StatusBadRequest {
		t.Fatalf("%d", w.Code)
	}
}

func TestHandlerTraduzErros(t *testing.T) {
	cases := []struct {
		err    error
		status int
		code   string
	}{
		{ErrDisabled, http.StatusNotFound, "disabled"},
		{ErrClosed, http.StatusConflict, "closed"},
		{ErrLimit, http.StatusConflict, "limit"},
		{ErrInvalidName, http.StatusBadRequest, "invalid_name"},
		{ErrNotFound, http.StatusNotFound, "not_found"},
		{ErrForbidden, http.StatusForbidden, "forbidden"},
	}
	for _, c := range cases {
		w := serve(&fakeSource{err: c.err}, http.MethodGet, "/api/name-vote", "")
		if w.Code != c.status || code(t, w) != c.code {
			t.Errorf("%v: %d %s", c.err, w.Code, w.Body)
		}
	}
	w := serve(&fakeSource{err: context.DeadlineExceeded}, http.MethodGet, "/api/name-vote", "")
	if w.Code != http.StatusInternalServerError || strings.Contains(w.Body.String(), "deadline") {
		t.Fatalf("erro interno vazou: %d %s", w.Code, w.Body)
	}
}

func TestHandlerInviteUsaOEnderecoDoPedido(t *testing.T) {
	src := &fakeSource{}
	w := serveWith(src, http.MethodPost, "/api/name-vote/invite", func(r *http.Request) {
		r.Host = "salinha.exemplo"
		r.Header.Set("X-Forwarded-Proto", "https")
	})
	if w.Code != http.StatusNoContent || src.gotLink != "https://salinha.exemplo/votacao-nome" {
		t.Fatalf("%d %q", w.Code, src.gotLink)
	}
	w = serveWith(src, http.MethodPost, "/api/name-vote/invite", func(r *http.Request) { r.Host = "localhost:8080" })
	if src.gotLink != "http://localhost:8080/votacao-nome" {
		t.Fatalf("sem proxy: %q", src.gotLink)
	}
	src.err = ErrClosed
	if w = serve(src, http.MethodPost, "/api/name-vote/invite", ""); w.Code != http.StatusConflict {
		t.Fatalf("fechada: %d", w.Code)
	}
}
