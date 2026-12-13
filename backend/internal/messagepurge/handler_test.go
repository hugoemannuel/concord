package messagepurge

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"

	"gin-quickstart/backend/internal/platform/authctx"
)

type fakeConfirmer struct{ ok, called bool }

func (f *fakeConfirmer) ConfirmPassword(c *gin.Context, _ string) (string, bool) {
	f.called = true
	if !f.ok {
		c.JSON(http.StatusForbidden, gin.H{"code": "wrong_password"})
		return "", false
	}
	return "ana", true
}

type fakePurger struct {
	startErr error
	total    int
	started  bool
}

func (f *fakePurger) Targets(context.Context, string) (Targets, error) { return Targets{}, nil }
func (f *fakePurger) Count(_ context.Context, _ string, s Scope) (int, error) {
	if err := s.Validate(); err != nil {
		return 0, err
	}
	return 3, nil
}
func (f *fakePurger) Start(context.Context, string, Scope) (int, error) {
	f.started = true
	return f.total, f.startErr
}
func (f *fakePurger) Progress(context.Context, string) (Progress, error) { return Progress{}, nil }

func serve(h *Handler, method, path, body string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	auth := func(c *gin.Context) { c.Set(authctx.UserIDKey, "ana") }
	Routes(r.Group(""), h, auth)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(method, path, strings.NewReader(body)))
	return w
}

const okBody = `{"where":"all","since":"all","password":"x","confirm":true}`

func TestPost(t *testing.T) {
	for _, tc := range []struct {
		nome       string
		body       string
		passwordOK bool
		startErr   error
		status     int
		trecho     string
		starts     bool
	}{
		{"sem confirmar", `{"where":"all","since":"all","password":"x"}`, true, nil, 400, "confirm_required", false},
		{"senha errada", okBody, false, nil, 403, "wrong_password", false},
		{"em andamento", okBody, true, ErrRunning, 409, "purge_running", true},
		{"vazio", okBody, true, ErrEmptyScope, 400, "empty_scope", true},
		{"alcance inválido", okBody, true, ErrInvalidScope, 400, "invalid_scope", true},
		{"ok", okBody, true, nil, 202, `{"total":312}`, true},
	} {
		conf, svc := &fakeConfirmer{ok: tc.passwordOK}, &fakePurger{startErr: tc.startErr, total: 312}
		w := serve(NewHandler(conf, svc), http.MethodPost, "/users/me/message-purge", tc.body)
		if w.Code != tc.status || !strings.Contains(w.Body.String(), tc.trecho) || svc.started != tc.starts {
			t.Errorf("%s: %d %s (iniciou=%v), want %d com %q", tc.nome, w.Code, w.Body.String(), svc.started, tc.status, tc.trecho)
		}
	}
}

func TestCountInvalido(t *testing.T) {
	w := serve(NewHandler(&fakeConfirmer{}, &fakePurger{}), http.MethodGet, "/users/me/message-purge/count?where=dm&since=all", "")
	if w.Code != 400 || !strings.Contains(w.Body.String(), "invalid_scope") {
		t.Fatalf("%d %s, want 400 invalid_scope", w.Code, w.Body.String())
	}
}

func TestCountOK(t *testing.T) {
	w := serve(NewHandler(&fakeConfirmer{}, &fakePurger{}), http.MethodGet, "/users/me/message-purge/count?where=all&since=7d", "")
	if w.Code != 200 || w.Body.String() != `{"count":3}` {
		t.Fatalf("%d %s, want 200 {\"count\":3}", w.Code, w.Body.String())
	}
}

func TestTargetsEProgress(t *testing.T) {
	h := NewHandler(&fakeConfirmer{}, &fakePurger{})
	if w := serve(h, http.MethodGet, "/users/me/message-purge/targets", ""); w.Code != 200 || !strings.Contains(w.Body.String(), `"servers"`) {
		t.Fatalf("targets: %d %s", w.Code, w.Body.String())
	}
	if w := serve(h, http.MethodGet, "/users/me/message-purge/progress", ""); w.Code != 200 || w.Body.String() != `{"remaining":0}` {
		t.Fatalf("progress: %d %s", w.Code, w.Body.String())
	}
}
