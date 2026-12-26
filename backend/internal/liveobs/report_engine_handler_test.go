package liveobs

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

type fakeEngines struct {
	dev               bool
	usesErr, notesErr error
	from              time.Time
}

func (f *fakeEngines) IsDev(context.Context, string) (bool, error) { return f.dev, nil }

func (f *fakeEngines) EngineUses(_ context.Context, from time.Time) ([]EngineUse, error) {
	f.from = from
	return []EngineUse{{LiveID: "1", UserID: "ana", Engine: EngineNative, Seconds: 20}}, f.usesErr
}

func (f *fakeEngines) EngineNotes(context.Context, time.Time) ([]EngineNote, error) {
	return []EngineNote{{Type: EventEngineFell, What: "no ar", Reason: "encoder_failed", Lives: 1, People: 1}}, f.notesErr
}

func getEngines(f *fakeEngines, query string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	h := NewEngineHandler(f)
	h.now = func() time.Time { return t0 }
	EngineRoutes(r.Group("/api"), h, func(c *gin.Context) { c.Set("userID", userAna) })
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/obs/engine"+query, nil))
	return w
}

func TestEngineHandlerSoParaDevsENoPeriodo(t *testing.T) {
	boom := errors.New("banco fora")
	tests := []struct {
		name  string
		f     fakeEngines
		query string
		want  int
	}{
		{"quem não é dev não vê", fakeEngines{}, "", http.StatusForbidden},
		{"dias inválidos", fakeEngines{dev: true}, "?days=15", http.StatusBadRequest},
		{"lives falham", fakeEngines{dev: true, usesErr: boom}, "", http.StatusInternalServerError},
		{"motivos falham", fakeEngines{dev: true, notesErr: boom}, "", http.StatusInternalServerError},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			f := tt.f
			if w := getEngines(&f, tt.query); w.Code != tt.want {
				t.Fatalf("status = %d, quer %d (%s)", w.Code, tt.want, w.Body)
			}
		})
	}
	f := &fakeEngines{dev: true}
	w := getEngines(f, "?days=2")
	var got EngineReport
	if err := json.Unmarshal(w.Body.Bytes(), &got); err != nil || w.Code != http.StatusOK {
		t.Fatalf("resposta %d: %v", w.Code, err)
	}
	if !f.from.Equal(t0.Add(-48*time.Hour)) || len(got.Engines) != 1 || len(got.Notes) != 1 || got.Encoders == nil {
		t.Errorf("relatório = %+v desde %v", got, f.from)
	}
}
