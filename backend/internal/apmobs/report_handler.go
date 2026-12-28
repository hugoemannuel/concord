package apmobs

import (
	"context"
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

const (
	maxOverviewRoutes = 50
	maxDetailTraces   = 40
	maxDetailSamples  = 30
)

type reportSource interface {
	QueryEndpointTimeline(ctx context.Context, from, to time.Time, bucket time.Duration) ([]TimelinePoint, error)
	QueryEndpointRows(ctx context.Context, from, to time.Time, limit int) ([]EndpointRow, error)
	QueryEndpointDetail(ctx context.Context, from, to time.Time, route, kind string) (EndpointDetail, error)
	QueryTraces(ctx context.Context, from, to time.Time, route, kind string, limit int) ([]StoredTrace, error)
	QueryRenderTimeline(ctx context.Context, from, to time.Time, bucket time.Duration) ([]TimelinePoint, error)
	QueryRenderScreens(ctx context.Context, from, to time.Time) ([]RenderScreenRow, error)
	QueryRenderDetail(ctx context.Context, from, to time.Time, screen string) (RenderDetail, error)
	QueryRenderSamples(ctx context.Context, from, to time.Time, screen string, limit int) ([]RenderSample, error)
}

// ReportHandler expõe os endpoints de leitura da aba Desempenho em /api/admin/desempenho.
type ReportHandler struct {
	source reportSource
	now    func() time.Time
}

// NewReportHandler cria o handler de leitura.
func NewReportHandler(source reportSource) *ReportHandler {
	return &ReportHandler{source: source, now: time.Now}
}

// Endpoints responde GET /api/admin/desempenho/endpoints?range=6h.
func (h *ReportHandler) Endpoints(c *gin.Context) {
	spec, from, to, ok := h.parseWindow(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	timeline, err := h.source.QueryEndpointTimeline(ctx, from, to, spec.Bucket)
	if err != nil {
		serverErr(c, "timeline endpoints", err)
		return
	}
	rows, err := h.source.QueryEndpointRows(ctx, from, to, maxOverviewRoutes)
	if err != nil {
		serverErr(c, "endpoints", err)
		return
	}
	problemMs, typicalMs, totalReqs := summarizeTimeline(timeline)
	spanMins := max(1.0, spec.Span.Minutes())
	c.JSON(http.StatusOK, EndpointsOverview{
		Range: spec.Key, Label: spec.Label, From: from, To: to,
		BucketMinutes: int(spec.Bucket / time.Minute),
		ProblemMs:     problemMs, TypicalMs: typicalMs,
		RequestsPerMin: float64(totalReqs) / spanMins,
		TotalRequests:  totalReqs,
		Timeline:       nonNil(timeline),
		Endpoints:      nonNil(rows),
	})
}

// EndpointDetail responde GET /api/admin/desempenho/endpoints/detalhe?route=...&kind=...&range=6h.
func (h *ReportHandler) EndpointDetail(c *gin.Context) {
	spec, from, to, ok := h.parseWindow(c)
	if !ok {
		return
	}
	route := c.Query("route")
	kind := c.DefaultQuery("kind", "json")
	if route == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "route obrigatório"})
		return
	}
	ctx := c.Request.Context()
	detail, err := h.source.QueryEndpointDetail(ctx, from, to, route, kind)
	if err != nil {
		serverErr(c, "detalhe endpoint", err)
		return
	}
	traces, err := h.source.QueryTraces(ctx, from, to, route, kind, maxDetailTraces)
	if err != nil {
		serverErr(c, "traces", err)
		return
	}
	detail.Range = spec.Key
	detail.Traces = nonNil(traces)
	c.JSON(http.StatusOK, detail)
}

// Render responde GET /api/admin/desempenho/render?range=6h.
func (h *ReportHandler) Render(c *gin.Context) {
	spec, from, to, ok := h.parseWindow(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	timeline, err := h.source.QueryRenderTimeline(ctx, from, to, spec.Bucket)
	if err != nil {
		serverErr(c, "timeline render", err)
		return
	}
	screens, err := h.source.QueryRenderScreens(ctx, from, to)
	if err != nil {
		serverErr(c, "render screens", err)
		return
	}
	problemMs, typicalMs, totalRenders := summarizeTimeline(timeline)
	spanMins := max(1.0, spec.Span.Minutes())
	c.JSON(http.StatusOK, RenderOverview{
		Range: spec.Key, Label: spec.Label, From: from, To: to,
		BucketMinutes: int(spec.Bucket / time.Minute),
		ProblemMs:     problemMs, TypicalMs: typicalMs,
		RendersPerMin: float64(totalRenders) / spanMins,
		TotalRenders:  totalRenders,
		Timeline:      nonNil(timeline),
		Screens:       nonNil(screens),
	})
}

// RenderDetail responde GET /api/admin/desempenho/render/detalhe?screen=...&range=6h.
func (h *ReportHandler) RenderDetail(c *gin.Context) {
	spec, from, to, ok := h.parseWindow(c)
	if !ok {
		return
	}
	screen := c.Query("screen")
	if !allowedScreens[screen] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "tela inválida"})
		return
	}
	ctx := c.Request.Context()
	detail, err := h.source.QueryRenderDetail(ctx, from, to, screen)
	if err != nil {
		serverErr(c, "detalhe render", err)
		return
	}
	samples, err := h.source.QueryRenderSamples(ctx, from, to, screen, maxDetailSamples)
	if err != nil {
		serverErr(c, "amostras render", err)
		return
	}
	detail.Range = spec.Key
	detail.Samples = nonNil(samples)
	c.JSON(http.StatusOK, detail)
}

func (h *ReportHandler) parseWindow(c *gin.Context) (RangeSpec, time.Time, time.Time, bool) {
	spec, err := ParseRange(c.Query("range"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return RangeSpec{}, time.Time{}, time.Time{}, false
	}
	to := h.now()
	return spec, to.Add(-spec.Span), to, true
}

func summarizeTimeline(points []TimelinePoint) (problemMs, typicalMs float64, total int) {
	var p50Weighted float64
	for _, p := range points {
		total += p.Count
		p50Weighted += p.P50Ms * float64(p.Count)
		if p.P95Ms > problemMs {
			problemMs = p.P95Ms
		}
	}
	if total > 0 {
		typicalMs = p50Weighted / float64(total)
	}
	return problemMs, typicalMs, total
}

func serverErr(c *gin.Context, what string, err error) {
	log.Printf("[apmobs] %s: %v", what, err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load"})
}

func nonNil[T any](s []T) []T {
	if s == nil {
		return []T{}
	}
	return s
}
