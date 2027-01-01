package apmobs

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
)

type fakeRenderSaver struct {
	windows []RenderWindow
	samples []RenderSample
	err     error
}

func (f *fakeRenderSaver) UpsertRenderWindows(_ context.Context, rows []RenderWindow) error {
	f.windows = append(f.windows, rows...)
	return f.err
}

func (f *fakeRenderSaver) InsertRenderSamples(_ context.Context, samples []RenderSample) error {
	f.samples = append(f.samples, samples...)
	return nil
}

func ingestRouter(store renderSaver, userID string) http.Handler {
	gin.SetMode(gin.TestMode)
	h := NewIngestHandler(store)
	r := gin.New()
	r.POST("/obs/render", func(c *gin.Context) {
		c.Set("userID", userID)
		h.Ingest(c)
	})
	return r
}

func post(r http.Handler, body string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/obs/render", bytes.NewBufferString(body)))
	return w
}

// O corpo é o do app já instalado: o formato não pode mudar.
func TestIngestHandlerValidatesAndFilters(t *testing.T) {
	store := &fakeRenderSaver{}
	w := post(ingestRouter(store, "u1"), `{
		"session_id":"s1","target":"web","app_version":"0.8.0",
		"windows":[
			{"screen":"AppShell","phase":"update","renders":3,"slow_renders":1,"total_ms":40,"base_total_ms":80,"max_ms":20,"buckets":[1,1,1]},
			{"screen":"Desconhecida","phase":"update","renders":5,"buckets":[5]},
			{"screen":"Chat","phase":"invalid","renders":5,"buckets":[5]}
		],
		"samples":[
			{"screen":"AppShell","phase":"update","actual_ms":20,"base_ms":40,"route_pattern":"/servers/:id/channels/:id"},
			{"screen":"AppShell","phase":"update","actual_ms":3,"base_ms":3},
			{"screen":"Invalida","phase":"mount","actual_ms":100,"base_ms":10}
		]
	}`)
	if w.Code != http.StatusNoContent {
		t.Fatalf("status = %d, want 204 (%s)", w.Code, w.Body.String())
	}
	if len(store.windows) != 1 || len(store.samples) != 1 {
		t.Fatalf("windows=%d samples=%d", len(store.windows), len(store.samples))
	}
	got := store.windows[0]
	if got.Screen != "AppShell" || len(got.Buckets) != 12 || got.Target != "web" || got.AppVersion != "0.8.0" {
		t.Fatalf("window inesperada: %+v", got)
	}
	if store.samples[0].RoutePattern != "/servers/:id/channels/:id" {
		t.Fatalf("amostra inesperada: %+v", store.samples[0])
	}
}

func TestIngestRecusas(t *testing.T) {
	if w := post(ingestRouter(&fakeRenderSaver{}, ""), `{}`); w.Code != http.StatusUnauthorized {
		t.Fatalf("sem conta = %d", w.Code)
	}
	if w := post(ingestRouter(&fakeRenderSaver{}, "u1"), `{`); w.Code != http.StatusBadRequest {
		t.Fatalf("corpo quebrado = %d", w.Code)
	}
	if w := post(ingestRouter(&fakeRenderSaver{err: errors.New("banco fora")}, "u1"), `{}`); w.Code != http.StatusInternalServerError {
		t.Fatalf("banco fora = %d", w.Code)
	}
}

// O id da sessão é o app que manda: trocar de id a cada envio furava o limite.
func TestIngestLimitaPorContaMesmoTrocandoDeSessao(t *testing.T) {
	store := &fakeRenderSaver{}
	r := ingestRouter(store, "u1")
	accepted := 0
	for i := range 100 {
		if w := post(r, fmt.Sprintf(`{"session_id":"s%d"}`, i)); w.Code == http.StatusNoContent {
			accepted++
		}
	}
	if accepted != ingestPerUser {
		t.Fatalf("aceitos = %d, quer %d", accepted, ingestPerUser)
	}
	r = ingestRouter(store, "u2")
	for range ingestPerWindow {
		post(r, `{"session_id":"s"}`)
	}
	w := post(r, `{"session_id":"s"}`)
	if w.Code != http.StatusTooManyRequests || w.Header().Get("Retry-After") == "" {
		t.Fatalf("mesma sessão = %d", w.Code)
	}
}

func TestSanitizeRenderBatchSegura(t *testing.T) {
	batch := RenderBatchInput{Target: "Geladeira"}
	for range 50 {
		batch.Windows = append(batch.Windows, RenderWindowInput{
			Screen: "Chat", Phase: "update", Renders: 2_000_000_000, SlowRenders: 2_000_000_001,
			TotalMs: 1e300, MaxMs: -4, Buckets: []int64{-1, 1 << 62},
		})
		batch.Samples = append(batch.Samples, RenderSampleInput{Screen: "Chat", Phase: "mount", ActualMs: 1e300})
	}
	windows, samples := sanitizeRenderBatch(batch, "0.8.0", time.Now())
	if len(windows) != maxWindowsBatch || len(samples) != maxSamplesBatch {
		t.Fatalf("lote = %d e %d", len(windows), len(samples))
	}
	w := windows[0]
	if w.Target != otherTarget || w.Renders != maxRenders || w.SlowRenders != maxRenders || w.TotalMs != maxTotalMs ||
		w.MaxMs != 0 || w.Buckets[0] != 0 || w.Buckets[1] != maxRenders {
		t.Fatalf("janela = %+v", w)
	}
	if samples[0].ActualMs != maxRenderMs {
		t.Fatalf("amostra = %+v", samples[0])
	}
}

func TestSanitizeRoutePattern(t *testing.T) {
	for raw, want := range map[string]string{
		"/servers/:id/channels/:id":                         "/servers/:id/channels/:id",
		"/dm/8f14e45f-ceea-467f-a0e6-9f3e2f0f1a11?m=3":      "/dm/:id",
		"/convite/segredocompridodemaisparaserumnomedetela": "/convite/:id",
		"/friends#topo": "/friends",
		"":              "",
	} {
		if got := sanitizeRoutePattern(raw); got != want {
			t.Errorf("%q = %q, quer %q", raw, got, want)
		}
	}
	long := sanitizeRoutePattern(strings.Repeat("/ação", 40))
	if len(long) > maxRoutePatLen || !utf8.ValidString(long) {
		t.Errorf("corte partiu uma letra: %q", long)
	}
}

func TestVersionGuard(t *testing.T) {
	var g versionGuard
	now := time.Date(2026, 12, 27, 12, 0, 0, 0, time.UTC)
	for raw, want := range map[string]string{
		"0.8.10": "0.8.10", " 1.2.3-BETA.1 ": "1.2.3-beta.1", "": otherVersion, "nicolas@x": otherVersion, "1": otherVersion,
	} {
		if got := g.label(raw, now); got != want {
			t.Errorf("%q = %q, quer %q", raw, got, want)
		}
	}
	for i := range maxVersions * 2 {
		g.label(fmt.Sprintf("9.9.%d", i), now)
	}
	if got := g.label("7.7.7", now); got != otherVersion {
		t.Errorf("versão depois do teto = %q", got)
	}
	if got := g.label("0.8.10", now); got != "0.8.10" {
		t.Errorf("versão já vista = %q", got)
	}
	if got := g.label("7.7.7", now.Add(24*time.Hour)); got != "7.7.7" {
		t.Errorf("no dia seguinte = %q", got)
	}
}
