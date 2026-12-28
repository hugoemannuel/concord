package apmobs

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

type fakeReportSource struct {
	epTimeline []TimelinePoint
	epRows     []EndpointRow
	epDetail   EndpointDetail
	traces     []StoredTrace
	rnTimeline []TimelinePoint
	rnScreens  []RenderScreenRow
	rnDetail   RenderDetail
	samples    []RenderSample
}

func (f *fakeReportSource) QueryEndpointTimeline(context.Context, time.Time, time.Time, time.Duration) ([]TimelinePoint, error) {
	return f.epTimeline, nil
}
func (f *fakeReportSource) QueryEndpointRows(context.Context, time.Time, time.Time, int) ([]EndpointRow, error) {
	return f.epRows, nil
}
func (f *fakeReportSource) QueryEndpointDetail(context.Context, time.Time, time.Time, string, string) (EndpointDetail, error) {
	return f.epDetail, nil
}
func (f *fakeReportSource) QueryTraces(context.Context, time.Time, time.Time, string, string, int) ([]StoredTrace, error) {
	return f.traces, nil
}
func (f *fakeReportSource) QueryRenderTimeline(context.Context, time.Time, time.Time, time.Duration) ([]TimelinePoint, error) {
	return f.rnTimeline, nil
}
func (f *fakeReportSource) QueryRenderScreens(context.Context, time.Time, time.Time) ([]RenderScreenRow, error) {
	return f.rnScreens, nil
}
func (f *fakeReportSource) QueryRenderDetail(context.Context, time.Time, time.Time, string) (RenderDetail, error) {
	return f.rnDetail, nil
}
func (f *fakeReportSource) QueryRenderSamples(context.Context, time.Time, time.Time, string, int) ([]RenderSample, error) {
	return f.samples, nil
}

func TestReportHandlerEndpointsAndRender(t *testing.T) {
	gin.SetMode(gin.TestMode)
	h := NewReportHandler(&fakeReportSource{
		epTimeline: []TimelinePoint{{P50Ms: 20, P95Ms: 120, Count: 60}},
		epRows:     []EndpointRow{{Route: "GET /x", Requests: 60}},
		rnTimeline: []TimelinePoint{{P50Ms: 4, P95Ms: 18, Count: 10}},
	})
	r := gin.New()
	r.GET("/ep", h.Endpoints)
	r.GET("/ep/d", h.EndpointDetail)
	r.GET("/rn", h.Render)
	r.GET("/rn/d", h.RenderDetail)

	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/ep?range=6h", nil))
	if w.Code != http.StatusOK {
		t.Fatalf("/ep status = %d", w.Code)
	}
	var ep EndpointsOverview
	if err := json.Unmarshal(w.Body.Bytes(), &ep); err != nil || ep.TotalRequests != 60 || ep.ProblemMs != 120 {
		t.Fatalf("overview inesperado: %+v %v", ep, err)
	}

	w2 := httptest.NewRecorder()
	r.ServeHTTP(w2, httptest.NewRequest(http.MethodGet, "/ep/d?range=6h", nil))
	if w2.Code != http.StatusBadRequest {
		t.Fatalf("esperava 400 sem route, got %d", w2.Code)
	}

	w3 := httptest.NewRecorder()
	r.ServeHTTP(w3, httptest.NewRequest(http.MethodGet, "/ep/d?route=GET+/x&kind=json", nil))
	if w3.Code != http.StatusOK {
		t.Fatalf("/ep/d status = %d", w3.Code)
	}

	w4 := httptest.NewRecorder()
	r.ServeHTTP(w4, httptest.NewRequest(http.MethodGet, "/rn?range=30m", nil))
	if w4.Code != http.StatusOK {
		t.Fatalf("/rn status = %d", w4.Code)
	}

	w5 := httptest.NewRecorder()
	r.ServeHTTP(w5, httptest.NewRequest(http.MethodGet, "/rn/d?screen=Desconhecida", nil))
	if w5.Code != http.StatusBadRequest {
		t.Fatalf("esperava 400 para tela desconhecida, got %d", w5.Code)
	}

	w6 := httptest.NewRecorder()
	r.ServeHTTP(w6, httptest.NewRequest(http.MethodGet, "/rn/d?screen=AppShell", nil))
	if w6.Code != http.StatusOK {
		t.Fatalf("/rn/d status = %d", w6.Code)
	}
}
