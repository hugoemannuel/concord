package xpevent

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

type fakeSource struct {
	err      error
	gotKind  Kind
	gotDur   time.Duration
	gotActor string
	canceled bool
}

func (f *fakeSource) Active() ActiveView {
	return ActiveView{Active: &Event{Kind: KindMaratona, Percent: 200}}
}
func (f *fakeSource) StartBy(_ context.Context, actorID string, k Kind, d time.Duration) (Event, error) {
	f.gotActor, f.gotKind, f.gotDur = actorID, k, d
	return Event{ID: 1, Kind: k, Percent: 200}, f.err
}
func (f *fakeSource) CancelActiveBy(_ context.Context, actorID string) error {
	f.gotActor = actorID
	f.canceled = true
	return f.err
}

func serve(src *fakeSource, user, method, path, body string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	auth := func(c *gin.Context) { c.Set("userID", user) }
	Routes(r.Group("/api"), NewHandler(src, []string{"tech"}), auth)
	w := httptest.NewRecorder()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	r.ServeHTTP(w, req)
	return w
}

// Qualquer pessoa logada vê o evento ativo.
func TestHandlerActive(t *testing.T) {
	w := serve(&fakeSource{}, "u1", http.MethodGet, "/api/xp-events/active", "")
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"kind":"maratona"`) {
		t.Errorf("GET = %d %s", w.Code, w.Body)
	}
}

// Disparar e cancelar é só do time tech; o resto leva 403.
func TestHandlerStartECancel(t *testing.T) {
	src := &fakeSource{}
	if w := serve(src, "u1", http.MethodPost, "/api/xp-events", `{"kind":"surpresa","minutes":30}`); w.Code != http.StatusForbidden {
		t.Errorf("POST de quem não é tech = %d", w.Code)
	}
	if w := serve(src, "u1", http.MethodDelete, "/api/xp-events/active", ""); w.Code != http.StatusForbidden || src.canceled {
		t.Errorf("DELETE de quem não é tech = %d", w.Code)
	}
	if w := serve(src, "tech", http.MethodPost, "/api/xp-events", `{"kind":"surpresa","minutes":30}`); w.Code != http.StatusCreated || src.gotKind != KindSurpresa || src.gotDur != 30*time.Minute {
		t.Errorf("POST = %d, %s %s", w.Code, src.gotKind, src.gotDur)
	}
	if w := serve(src, "tech", http.MethodPost, "/api/xp-events", `{`); w.Code != http.StatusBadRequest {
		t.Errorf("POST inválido = %d", w.Code)
	}
	if w := serve(src, "tech", http.MethodDelete, "/api/xp-events/active", ""); w.Code != http.StatusNoContent || !src.canceled {
		t.Errorf("DELETE = %d", w.Code)
	}
}

// Erros do domínio viram status.
func TestHandlerErros(t *testing.T) {
	casos := []struct {
		err    error
		status int
	}{
		{ErrInvalid, http.StatusBadRequest},
		{ErrNoActive, http.StatusNotFound},
		{ErrHoliday, http.StatusConflict},
		{errors.New("banco fora"), http.StatusInternalServerError},
	}
	for _, c := range casos {
		w := serve(&fakeSource{err: c.err}, "tech", http.MethodDelete, "/api/xp-events/active", "")
		if w.Code != c.status {
			t.Errorf("%v = %d, quero %d", c.err, w.Code, c.status)
		}
	}
}
