package serverstats

import (
	"context"
	"errors"
	"log"
	"net/http"
	"strconv"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

const defaultDays = "30"

type reporter interface {
	Report(ctx context.Context, serverID, userID string, days int) (Report, error)
}

type Handler struct {
	service reporter
}

func NewHandler(service reporter) *Handler {
	return &Handler{service: service}
}

// Get: GET /servers/:id/stats?days=7|30|90 (Gerenciar servidor).
func (h *Handler) Get(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	serverID := c.Param("id")
	if uuid.Validate(serverID) != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid server id"})
		return
	}
	days, _ := strconv.Atoi(c.DefaultQuery("days", defaultDays)) // texto vira 0, que não é período
	report, err := h.service.Report(c.Request.Context(), serverID, userID, days)
	if err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, report)
}

func respondError(c *gin.Context, err error) {
	status, code, ok := permission.HTTPError(err)
	switch {
	case ok:
		c.JSON(status, gin.H{"error": err.Error(), "code": code})
	case errors.Is(err, ErrInvalidPeriod):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error(), "code": "invalid_period"})
	case errors.Is(err, ErrServerNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	default:
		log.Printf("[estatísticas] %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "falha ao carregar as estatísticas"})
	}
}
