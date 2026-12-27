package apmobs

import (
	"context"
	"log"
	"net/http"
	"strings"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"
	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

const (
	maxBodyBytes    = 16 << 10
	ingestPerWindow = 6
	ingestWindow    = 5 * time.Minute
	ingestKeys      = 10_000
	maxWindowsBatch = 30
	maxSamplesBatch = 10
	maxRoutePatLen  = 80
)

var allowedScreens = map[string]bool{
	"AppShell":      true,
	"Chat":          true,
	"Friends":       true,
	"ServerSidebar": true,
	"CallOverlay":   true,
	"AdminPanel":    true,
	"Observability": true,
	"Settings":      true,
	"Profile":       true,
	"Improvements":  true,
}

type renderSaver interface {
	UpsertRenderWindows(ctx context.Context, rows []RenderWindow) error
	InsertRenderSamples(ctx context.Context, samples []RenderSample) error
}

// IngestHandler recebe lotes de renderização React via POST /api/obs/render.
type IngestHandler struct {
	store   renderSaver
	limiter *ratelimit.Limiter
	now     func() time.Time
}

// NewIngestHandler cria o handler de ingestão de métricas de render.
func NewIngestHandler(store renderSaver) *IngestHandler {
	return &IngestHandler{
		store:   store,
		limiter: ratelimit.New(ingestPerWindow, ingestWindow, ingestKeys),
		now:     time.Now,
	}
}

// Ingest processa POST /api/obs/render (204 em sucesso).
func (h *IngestHandler) Ingest(c *gin.Context) {
	userID := c.GetString("userID")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBodyBytes)
	var batch RenderBatchInput
	if err := c.ShouldBindJSON(&batch); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid body"})
		return
	}
	session := cut(batch.SessionID, 36)
	if retry, ok := h.limiter.Allow(userID + ":" + session); !ok {
		c.Header("Retry-After", ratelimit.RetryAfterSeconds(retry))
		c.JSON(http.StatusTooManyRequests, gin.H{"error": "too many reports"})
		return
	}
	now := h.now()
	windows, samples := sanitizeRenderBatch(batch, now)
	ctx := c.Request.Context()
	if err := h.store.UpsertRenderWindows(ctx, windows); err != nil {
		log.Printf("[apmobs] render windows: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save"})
		return
	}
	if err := h.store.InsertRenderSamples(ctx, samples); err != nil {
		log.Printf("[apmobs] render samples: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save"})
		return
	}
	c.Status(http.StatusNoContent)
}

func sanitizeRenderBatch(b RenderBatchInput, now time.Time) ([]RenderWindow, []RenderSample) {
	winAt := now.Truncate(time.Minute)
	target := sanitizeTarget(b.Target)
	version := cut(strings.TrimSpace(b.AppVersion), 32)
	wantBuckets := len(apptrace.RenderBounds) + 1

	windows := make([]RenderWindow, 0, min(len(b.Windows), maxWindowsBatch))
	for _, w := range b.Windows {
		if len(windows) >= maxWindowsBatch {
			break
		}
		if !allowedScreens[w.Screen] || !isValidPhase(w.Phase) || w.Renders <= 0 {
			continue
		}
		buckets := normalizeBuckets(w.Buckets, wantBuckets)
		windows = append(windows, RenderWindow{
			WindowAt: winAt, Screen: w.Screen, Phase: w.Phase,
			Renders: w.Renders, SlowRenders: max(0, w.SlowRenders),
			TotalMs: max(0, w.TotalMs), BaseTotalMs: max(0, w.BaseTotalMs),
			MaxMs: max(0, w.MaxMs), Buckets: buckets,
		})
	}

	samples := make([]RenderSample, 0, min(len(b.Samples), maxSamplesBatch))
	for _, s := range b.Samples {
		if len(samples) >= maxSamplesBatch {
			break
		}
		if !allowedScreens[s.Screen] || !isValidPhase(s.Phase) {
			continue
		}
		samples = append(samples, RenderSample{
			CapturedAt: now, Screen: s.Screen, Phase: s.Phase,
			ActualMs: max(0, s.ActualMs), BaseMs: max(0, s.BaseMs),
			RoutePattern: cut(strings.TrimSpace(s.RoutePattern), maxRoutePatLen),
			Target:       target, AppVersion: version,
		})
	}
	return windows, samples
}

func isValidPhase(phase string) bool {
	return phase == "mount" || phase == "update"
}

func sanitizeTarget(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "desktop", "web", "android":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		return "desktop"
	}
}

func normalizeBuckets(in []int64, size int) []int64 {
	out := make([]int64, size)
	for i := 0; i < size && i < len(in); i++ {
		if in[i] > 0 {
			out[i] = in[i]
		}
	}
	return out
}

func cut(s string, maxLen int) string {
	if len(s) > maxLen {
		return s[:maxLen]
	}
	return s
}
