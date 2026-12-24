package retrospectiva

import (
	"context"
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

type source interface {
	Window(userID string) Window
	Report(ctx context.Context, userID string) (Report, error)
}

type Handler struct {
	service source
}

func NewHandler(service source) *Handler { return &Handler{service: service} }

// refuseGuest: o visitante (token de call, memberOrGuest) não tem retrospectiva.
func refuseGuest(c *gin.Context) {
	if c.GetBool("guest") {
		refuse(c)
		c.Abort()
	}
}

func refuse(c *gin.Context) {
	c.JSON(http.StatusForbidden, gin.H{"error": ErrNotEligible.Error(), "code": "not_eligible"})
}

// Window: GET /retrospectiva/janela.
func (h *Handler) Window(c *gin.Context) {
	if userID, ok := authctx.UserID(c); ok {
		c.JSON(http.StatusOK, h.service.Window(userID))
	}
}

// Get: GET /retrospectiva, sempre a de quem pede.
func (h *Handler) Get(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	report, err := h.service.Report(c.Request.Context(), userID)
	switch {
	case err == nil:
		c.JSON(http.StatusOK, report)
	case errors.Is(err, ErrNotEligible):
		refuse(c)
	default:
		log.Printf("[retrospectiva] %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível montar a retrospectiva"})
	}
}
