package apmobs

import (
	"bytes"
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

type fakeRenderSaver struct {
	windows []RenderWindow
	samples []RenderSample
}

func (f *fakeRenderSaver) UpsertRenderWindows(_ context.Context, rows []RenderWindow) error {
	f.windows = append(f.windows, rows...)
	return nil
}

func (f *fakeRenderSaver) InsertRenderSamples(_ context.Context, samples []RenderSample) error {
	f.samples = append(f.samples, samples...)
	return nil
}

func TestIngestHandlerValidatesAndFilters(t *testing.T) {
	gin.SetMode(gin.TestMode)
	store := &fakeRenderSaver{}
	h := NewIngestHandler(store)
	r := gin.New()
	r.POST("/obs/render", func(c *gin.Context) {
		c.Set("userID", "u1")
		h.Ingest(c)
	})

	body := `{
		"session_id":"s1","target":"web","app_version":"0.8.0",
		"windows":[
			{"screen":"AppShell","phase":"update","renders":3,"slow_renders":1,"total_ms":40,"base_total_ms":80,"max_ms":20,"buckets":[1,1,1]},
			{"screen":"Desconhecida","phase":"update","renders":5,"buckets":[5]},
			{"screen":"Chat","phase":"invalid","renders":5,"buckets":[5]}
		],
		"samples":[
			{"screen":"AppShell","phase":"update","actual_ms":20,"base_ms":40,"route_pattern":"/servers/:id/channels/:id"},
			{"screen":"Invalida","phase":"mount","actual_ms":10,"base_ms":10}
		]
	}`
	req := httptest.NewRequest(http.MethodPost, "/obs/render", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusNoContent {
		t.Fatalf("status = %d, want 204 (%s)", w.Code, w.Body.String())
	}
	if len(store.windows) != 1 || len(store.samples) != 1 {
		t.Fatalf("windows=%d samples=%d", len(store.windows), len(store.samples))
	}
	if store.windows[0].Screen != "AppShell" || len(store.windows[0].Buckets) != 12 {
		t.Fatalf("window inesperada: %+v", store.windows[0])
	}
}
