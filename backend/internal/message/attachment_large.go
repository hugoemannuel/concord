package message

import (
	"net/http"
	"time"

	"gin-quickstart/backend/internal/platform/media"
	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Anexo grande (acima de media.LargeFileBytes) passa por duas travas que o pequeno não tem:
// o disco com folga e um limite por pessoa. Ver docs/adr/0162-anexos-de-ate-100-mb.md.

const (
	// largePerDay: quantos anexos grandes cada pessoa (ou bot) manda em largeWindow (2 GB).
	largePerDay = 20
	largeWindow = 24 * time.Hour
	largeKeys   = 20000
)

// LargeUploads conta os anexos grandes de cada pessoa, somando canal, conversa e fórum.
type LargeUploads struct {
	sent *ratelimit.Limiter
}

func NewLargeUploads() *LargeUploads {
	return &LargeUploads{sent: ratelimit.New(largePerDay, largeWindow, largeKeys)}
}

// isLargeUpload: pelo Content-Length; sem ele (-1), conta como grande.
func isLargeUpload(length int64) bool {
	return length < 0 || length > media.LargeFileBytes+multipartOverhead
}

// admitLarge responde a recusa e devolve false, ou reserva o lugar do anexo grande. O upload
// que não der certo devolve o lugar (giveBack).
func (h *AttachmentHandler) admitLarge(c *gin.Context, uploaderID string) (giveBack func(), ok bool) {
	if !isLargeUpload(c.Request.ContentLength) {
		return func() {}, true
	}
	if !h.space.HasLargeRoom(h.maxFileBytes) {
		c.JSON(http.StatusInsufficientStorage, gin.H{"error": "server low on space for large files", "code": "large_uploads_paused"})
		return nil, false
	}
	if retry, ok := h.large.sent.Reserve(uploaderID); !ok {
		c.Header("Retry-After", ratelimit.RetryAfterSeconds(retry))
		c.JSON(http.StatusTooManyRequests, gin.H{"error": "too many large files", "code": "large_upload_limit"})
		return nil, false
	}
	return func() { h.large.sent.Undo(uploaderID) }, true
}
