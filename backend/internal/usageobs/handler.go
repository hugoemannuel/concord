package usageobs

import (
	"context"
	"log"
	"net/http"
	"time"

	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Limites do POST /obs/usage: o app manda a cada 5 minutos de uso e quando a
// janela some; a folga cobre dois aparelhos.
const (
	maxBodyBytes = 4 << 10
	perWindow    = 12
	rateWindow   = 5 * time.Minute
	limiterKeys  = 10_000
)

type reportStore interface {
	SaveReport(ctx context.Context, userID string, day time.Time, r Report) error
}

// Handler recebe a contagem dos apps.
type Handler struct {
	store   reportStore
	limiter *ratelimit.Limiter
	now     func() time.Time
}

func NewHandler(store reportStore) *Handler {
	return &Handler{store: store, limiter: ratelimit.New(perWindow, rateWindow, limiterKeys), now: time.Now}
}

// Ingest: POST /obs/usage. 204 = somado.
func (h *Handler) Ingest(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	if retry, ok := h.limiter.Allow(userID); !ok {
		c.Header("Retry-After", ratelimit.RetryAfterSeconds(retry))
		c.JSON(http.StatusTooManyRequests, gin.H{"error": "too many reports"})
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBodyBytes)
	var r Report
	if err := c.ShouldBindJSON(&r); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid body"})
		return
	}
	if err := r.Validate(); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	r.Uses = r.known()
	if err := h.store.SaveReport(c.Request.Context(), userID, r.day(h.now()), r); err != nil {
		log.Printf("[uso] envio do app: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save"})
		return
	}
	c.Status(http.StatusNoContent)
}
