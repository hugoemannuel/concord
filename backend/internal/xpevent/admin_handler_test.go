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

type fakeAdminSource struct {
	err       error
	overview  AdminOverview
	gotActor  string
	gotID     int64
	gotSched  ScheduleInput
	gotResch  RescheduleInput
	cancelled bool
}

func (f *fakeAdminSource) AdminOverview(context.Context) (AdminOverview, error) {
	return f.overview, f.err
}

func (f *fakeAdminSource) Schedule(_ context.Context, actorID string, in ScheduleInput) (AdminEvent, error) {
	f.gotActor, f.gotSched = actorID, in
	return AdminEvent{ID: 10, Kind: in.Kind, Percent: 200, Manual: true, Status: "scheduled"}, f.err
}

func (f *fakeAdminSource) Reschedule(_ context.Context, actorID string, id int64, in RescheduleInput) (AdminEvent, error) {
	f.gotActor, f.gotID, f.gotResch = actorID, id, in
	return AdminEvent{ID: id, Kind: in.Kind, Percent: 200, Status: "scheduled"}, f.err
}

func (f *fakeAdminSource) CancelByID(_ context.Context, actorID string, id int64) error {
	f.gotActor, f.gotID, f.cancelled = actorID, id, true
	return f.err
}

func serveAdmin(src *fakeAdminSource, method, path, body string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	auth := func(c *gin.Context) { c.Set("userID", "tech") }
	requireTeam := func(c *gin.Context) { c.Next() }
	AdminRoutes(r.Group("/api"), NewAdminHandler(src), auth, requireTeam)
	w := httptest.NewRecorder()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	r.ServeHTTP(w, req)
	return w
}

func TestAdminHandlerOverview(t *testing.T) {
	src := &fakeAdminSource{
		overview: AdminOverview{
			Upcoming: []AdminEvent{{ID: 2, Kind: KindHappyHour, Status: "scheduled"}},
			History:  []AdminEvent{},
		},
	}
	w := serveAdmin(src, http.MethodGet, "/api/admin/xp-events", "")
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"kind":"happy_hour"`) {
		t.Fatalf("GET = %d %s", w.Code, w.Body)
	}
	src.err = errors.New("db down")
	if w := serveAdmin(src, http.MethodGet, "/api/admin/xp-events", ""); w.Code != http.StatusInternalServerError {
		t.Errorf("GET erro = %d, quero 500", w.Code)
	}
}

func TestAdminHandlerCreate(t *testing.T) {
	src := &fakeAdminSource{}
	w := serveAdmin(src, http.MethodPost, "/api/admin/xp-events", `{"kind":"surpresa","minutes":60}`)
	if w.Code != http.StatusCreated || src.gotActor != "tech" || src.gotSched.StartsAt != nil || src.gotSched.Duration != time.Hour {
		t.Fatalf("POST agora = %d %+v", w.Code, src)
	}
	w = serveAdmin(src, http.MethodPost, "/api/admin/xp-events", `{"kind":"maratona","title":"Lançamento do Salinha Oficial","percent":300,"starts_at":"2026-10-10T22:00:00Z","minutes":2880}`)
	if w.Code != http.StatusCreated || src.gotSched.StartsAt == nil || src.gotSched.Duration != 48*time.Hour || src.gotSched.Title != "Lançamento do Salinha Oficial" || src.gotSched.Percent != 300 {
		t.Fatalf("POST futuro custom = %d %+v", w.Code, src)
	}
	if w := serveAdmin(src, http.MethodPost, "/api/admin/xp-events", `{`); w.Code != http.StatusBadRequest {
		t.Errorf("JSON inválido = %d", w.Code)
	}
	if w := serveAdmin(src, http.MethodPost, "/api/admin/xp-events", `{"kind":"surpresa","starts_at":"invalido","minutes":60}`); w.Code != http.StatusBadRequest {
		t.Errorf("data inválida = %d", w.Code)
	}
	if w := serveAdmin(src, http.MethodPost, "/api/admin/xp-events", `{"kind":"surpresa","minutes":999999999999}`); w.Code != http.StatusBadRequest {
		t.Errorf("overflow de minutos = %d, quero 400", w.Code)
	}
	src.err = ErrConflict
	if w := serveAdmin(src, http.MethodPost, "/api/admin/xp-events", `{"kind":"surpresa","minutes":60}`); w.Code != http.StatusConflict {
		t.Errorf("conflito = %d, quero 409", w.Code)
	}
}

func TestAdminHandlerUpdate(t *testing.T) {
	src := &fakeAdminSource{}
	w := serveAdmin(src, http.MethodPatch, "/api/admin/xp-events/7", `{"kind":"weekend","title":"Fim de Semana 3x","percent":300,"starts_at":"2026-10-10T03:00:00Z","minutes":4320}`)
	if w.Code != http.StatusOK || src.gotID != 7 || src.gotResch.Kind != KindWeekend || src.gotResch.Duration != 72*time.Hour || src.gotResch.Title != "Fim de Semana 3x" || src.gotResch.Percent != 300 {
		t.Fatalf("PATCH = %d %+v", w.Code, src)
	}
	if w := serveAdmin(src, http.MethodPatch, "/api/admin/xp-events/abc", `{}`); w.Code != http.StatusBadRequest {
		t.Errorf("id inválido = %d", w.Code)
	}
	if w := serveAdmin(src, http.MethodPatch, "/api/admin/xp-events/7", `{`); w.Code != http.StatusBadRequest {
		t.Errorf("JSON inválido = %d", w.Code)
	}
	if w := serveAdmin(src, http.MethodPatch, "/api/admin/xp-events/7", `{"kind":"weekend","starts_at":"nao-e-data","minutes":60}`); w.Code != http.StatusBadRequest {
		t.Errorf("data inválida = %d", w.Code)
	}
	src.err = ErrNotEditable
	if w := serveAdmin(src, http.MethodPatch, "/api/admin/xp-events/7", `{"kind":"weekend","starts_at":"2026-10-10T03:00:00Z","minutes":60}`); w.Code != http.StatusConflict {
		t.Errorf("not editable = %d, quero 409", w.Code)
	}
}

func TestAdminHandlerCancel(t *testing.T) {
	src := &fakeAdminSource{}
	w := serveAdmin(src, http.MethodDelete, "/api/admin/xp-events/42", "")
	if w.Code != http.StatusNoContent || !src.cancelled || src.gotID != 42 || src.gotActor != "tech" {
		t.Fatalf("DELETE = %d %+v", w.Code, src)
	}
	if w := serveAdmin(src, http.MethodDelete, "/api/admin/xp-events/xyz", ""); w.Code != http.StatusBadRequest {
		t.Errorf("id inválido = %d", w.Code)
	}
	for _, c := range []struct {
		err    error
		status int
	}{
		{ErrNotFound, http.StatusNotFound},
		{ErrHoliday, http.StatusConflict},
		{ErrNotEditable, http.StatusConflict},
	} {
		src.err = c.err
		if w := serveAdmin(src, http.MethodDelete, "/api/admin/xp-events/42", ""); w.Code != c.status {
			t.Errorf("%v = %d, quero %d", c.err, w.Code, c.status)
		}
	}
}
