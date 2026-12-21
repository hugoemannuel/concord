package agegate

import (
	"context"
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// Gate é o que o Handler usa do Service.
type Gate interface {
	State(ctx context.Context, userID string) (State, error)
	Confirm(ctx context.Context, userID string) (State, error)
	Undo(ctx context.Context, userID string) (State, error)
}

type Handler struct {
	service Gate
}

func NewHandler(s Gate) *Handler { return &Handler{service: s} }

// Get: GET /users/me/age-gate.
func (h *Handler) Get(c *gin.Context) { h.respond(c, h.service.State) }

// Confirm: PUT /users/me/age-gate ("tenho 18 anos ou mais").
func (h *Handler) Confirm(c *gin.Context) { h.respond(c, h.service.Confirm) }

// Undo: DELETE /users/me/age-gate.
func (h *Handler) Undo(c *gin.Context) { h.respond(c, h.service.Undo) }

func (h *Handler) respond(c *gin.Context, do func(context.Context, string) (State, error)) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	state, err := do(c.Request.Context(), userID)
	switch {
	case err == nil:
		c.JSON(http.StatusOK, state)
	case errors.Is(err, ErrUnderage):
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error(), "code": "underage"})
	case errors.Is(err, ErrWaiting):
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error(), "code": "birthday_changed", "available_at": state.AvailableAt})
	default:
		log.Printf("[agegate] %s: %v", userID, err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to check age gate"})
	}
}

func Routes(router *gin.RouterGroup, h *Handler, auth gin.HandlerFunc) {
	gate := router.Group("/users/me/age-gate", auth)
	gate.GET("", h.Get)
	gate.PUT("", h.Confirm)
	gate.DELETE("", h.Undo)
}
