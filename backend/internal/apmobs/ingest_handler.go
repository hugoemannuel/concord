package apmobs

import (
	"context"
	"log"
	"net/http"
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

const (
	maxBodyBytes    = 16 << 10
	ingestPerWindow = 6
	// ingestPerUser: o id da sessão é o app que escolhe, então a conta também
	// tem um teto (cabem uns 5 aparelhos abertos ao mesmo tempo).
	ingestPerUser = 30
	ingestWindow  = 5 * time.Minute
	ingestKeys    = 10_000
)

type renderSaver interface {
	UpsertRenderWindows(ctx context.Context, rows []RenderWindow) error
	InsertRenderSamples(ctx context.Context, samples []RenderSample) error
}

// IngestHandler recebe lotes de renderização React via POST /api/obs/render.
type IngestHandler struct {
	store    renderSaver
	sessions *ratelimit.Limiter
	users    *ratelimit.Limiter
	versions versionGuard
	now      func() time.Time
}

// NewIngestHandler cria o handler de ingestão de métricas de render.
func NewIngestHandler(store renderSaver) *IngestHandler {
	return &IngestHandler{
		store:    store,
		sessions: ratelimit.New(ingestPerWindow, ingestWindow, ingestKeys),
		users:    ratelimit.New(ingestPerUser, ingestWindow, ingestKeys),
		now:      time.Now,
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
	if retry, ok := h.allow(userID, cut(batch.SessionID, 36)); !ok {
		c.Header("Retry-After", ratelimit.RetryAfterSeconds(retry))
		c.JSON(http.StatusTooManyRequests, gin.H{"error": "too many reports"})
		return
	}
	if err := h.save(c.Request.Context(), batch); err != nil {
		log.Printf("[apmobs] render: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save"})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *IngestHandler) allow(userID, session string) (time.Duration, bool) {
	if retry, ok := h.sessions.Allow(userID + ":" + session); !ok {
		return retry, false
	}
	return h.users.Allow(userID)
}

func (h *IngestHandler) save(ctx context.Context, batch RenderBatchInput) error {
	now := h.now()
	windows, samples := sanitizeRenderBatch(batch, h.versions.label(batch.AppVersion, now), now)
	if err := h.store.UpsertRenderWindows(ctx, windows); err != nil {
		return err
	}
	return h.store.InsertRenderSamples(ctx, samples)
}
