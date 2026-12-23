package gamesuggestion

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

type rig struct {
	store *fakeStore
	http  http.Handler
}

// newRig: user é quem está logado (o middleware de auth de mentira).
func newRig(t *testing.T) *rig {
	t.Helper()
	gin.SetMode(gin.TestMode)
	st := &fakeStore{}
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(newTestService(st)), func(c *gin.Context) { c.Set("userID", c.GetHeader("X-User")) })
	return &rig{store: st, http: r}
}

func (r *rig) do(user, method, payload string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	req := httptest.NewRequest(method, "/api/sugestoes-de-jogos", strings.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-User", user)
	r.http.ServeHTTP(w, req)
	return w
}

func TestHandlerSugereEOTimeVe(t *testing.T) {
	r := newRig(t)
	if w := r.do("u1", http.MethodPost, `{"game":" Valheim "}`); w.Code != http.StatusCreated || !strings.Contains(w.Body.String(), `"game":"Valheim"`) {
		t.Fatalf("POST = %d %s", w.Code, w.Body)
	}
	if w := r.do("u1", http.MethodGet, ""); w.Code != http.StatusOK || w.Body.String() != `{"suggestions":[],"groups":[],"total":0,"can_view":false}` {
		t.Errorf("GET de quem não é do time = %d %s", w.Code, w.Body)
	}
	w := r.do("tech", http.MethodGet, "")
	body := w.Body.String()
	if w.Code != http.StatusOK || !strings.Contains(body, `"can_view":true`) || !strings.Contains(body, `"game":"Valheim"`) ||
		!strings.Contains(body, `"groups":[{"game":"Valheim","people":1,"requests":1`) {
		t.Errorf("GET do time = %d %s", w.Code, w.Body)
	}
}

func TestHandlerErros(t *testing.T) {
	casos := []struct {
		nome, user, method, payload string
		err                         error
		status                      int
	}{
		{"JSON quebrado", "u1", http.MethodPost, `{`, nil, http.StatusBadRequest},
		{"sem jogo", "u1", http.MethodPost, `{"game":"  "}`, nil, http.StatusBadRequest},
		{"banco fora no envio", "u1", http.MethodPost, `{"game":"Valheim"}`, errors.New("fora"), http.StatusInternalServerError},
		{"banco fora na lista", "tech", http.MethodGet, "", errors.New("fora"), http.StatusInternalServerError},
	}
	for _, c := range casos {
		r := newRig(t)
		r.store.err = c.err
		if w := r.do(c.user, c.method, c.payload); w.Code != c.status {
			t.Errorf("%s = %d %s, quero %d", c.nome, w.Code, w.Body, c.status)
		}
	}
}

// Sugestão demais da mesma pessoa vira 429; outra pessoa continua podendo.
func TestHandlerLimitaPorPessoa(t *testing.T) {
	r := newRig(t)
	for i := range suggestionsPerWindow {
		if w := r.do("u1", http.MethodPost, `{"game":"Valheim"}`); w.Code != http.StatusCreated {
			t.Fatalf("sugestão %d = %d %s", i+1, w.Code, w.Body)
		}
	}
	if w := r.do("u1", http.MethodPost, `{"game":"Valheim"}`); w.Code != http.StatusTooManyRequests || w.Header().Get("Retry-After") == "" {
		t.Errorf("passou do limite = %d %s", w.Code, w.Body)
	}
	if w := r.do("u2", http.MethodPost, `{"game":"Valheim"}`); w.Code != http.StatusCreated {
		t.Errorf("outra pessoa = %d %s", w.Code, w.Body)
	}
	// Ver a lista não gasta o limite de envio.
	if w := r.do("u1", http.MethodGet, ""); w.Code != http.StatusOK {
		t.Errorf("GET depois do limite = %d", w.Code)
	}
}
