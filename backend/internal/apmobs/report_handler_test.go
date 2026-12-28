package apmobs

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

type fakeReports struct {
	window Window
	key    string
	err    error
}

func (f *fakeReports) see(w Window, key string) error {
	f.window, f.key = w, key
	return f.err
}

func (f *fakeReports) Summary(_ context.Context, w Window) (Summary, error) {
	return Summary{WindowInfo: infoOf(w)}, f.see(w, "resumo")
}

func (f *fakeReports) Attention(_ context.Context, w Window) ([]AttentionItem, error) {
	return []AttentionItem{}, f.see(w, "atencao")
}

func (f *fakeReports) Endpoints(_ context.Context, w Window) (EndpointsOverview, error) {
	return EndpointsOverview{WindowInfo: infoOf(w), TotalRequests: 60, ProblemMs: 120}, f.see(w, "endpoints")
}

func (f *fakeReports) EndpointDetail(_ context.Context, w Window, route string) (EndpointDetail, error) {
	return EndpointDetail{Route: route}, f.see(w, route)
}

func (f *fakeReports) Queries(_ context.Context, w Window) (QueriesOverview, error) {
	return QueriesOverview{}, f.see(w, "consultas")
}

func (f *fakeReports) QueryDetail(_ context.Context, w Window, id string) (QueryDetail, error) {
	return QueryDetail{}, f.see(w, id)
}

func (f *fakeReports) Render(_ context.Context, w Window) (RenderOverview, error) {
	return RenderOverview{}, f.see(w, "render")
}

func (f *fakeReports) RenderDetail(_ context.Context, w Window, screen string) (RenderDetail, error) {
	return RenderDetail{}, f.see(w, screen)
}

func reportRouter(source reportSource) http.Handler {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	pass := func(*gin.Context) {}
	h := NewReportHandler(source)
	AdminRoutes(r.Group("/api"), h, pass, pass)
	return r
}

func get(r http.Handler, path string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/admin/desempenho"+path, nil))
	return w
}

func TestReportRoutes(t *testing.T) {
	source := &fakeReports{}
	r := reportRouter(source)
	for path, key := range map[string]string{
		"/resumo?range=5m":                      "resumo",
		"/atencao":                              "atencao",
		"/endpoints?range=24h":                  "endpoints",
		"/endpoints/detalhe?route=GET+/x&kind=": "GET /x",
		"/consultas":                            "consultas",
		"/consultas/detalhe?id=ab":              "ab",
		"/render?range=30m":                     "render",
		"/render/detalhe?screen=AppShell":       "AppShell",
	} {
		if w := get(r, path); w.Code != http.StatusOK || source.key != key {
			t.Errorf("%s = %d, chave %q", path, w.Code, source.key)
		}
	}
	for _, path := range []string{"/resumo?range=99y", "/resumo?from=ontem", "/endpoints/detalhe", "/render/detalhe?screen=Outra"} {
		if w := get(r, path); w.Code != http.StatusBadRequest {
			t.Errorf("%s = %d, quer 400", path, w.Code)
		}
	}
}

// O app já instalado lê estes nomes.
func TestEndpointsMantemOsCamposDoAppAntigo(t *testing.T) {
	w := get(reportRouter(&fakeReports{}), "/endpoints?range=6h")
	var got map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{"range", "bucket_minutes", "problem_ms", "typical_ms", "requests_per_min", "total_requests", "timeline", "endpoints"} {
		if _, ok := got[key]; !ok {
			t.Errorf("faltou %q em %s", key, w.Body.String())
		}
	}
}

func TestReportErros(t *testing.T) {
	if w := get(reportRouter(&fakeReports{err: ErrQueryNotFound}), "/consultas/detalhe?id=zz"); w.Code != http.StatusNotFound {
		t.Errorf("consulta sumida = %d", w.Code)
	}
	if w := get(reportRouter(&fakeReports{err: errors.New("caiu")}), "/resumo"); w.Code != http.StatusInternalServerError {
		t.Errorf("banco fora = %d", w.Code)
	}
}
