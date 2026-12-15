package cs2

import (
	"context"
	"errors"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

// source: o que o handler usa do Service.
type source interface {
	View(ctx context.Context, userID string) (View, error)
	Link(ctx context.Context, userID string, in LinkInput) (View, error)
	Unlink(ctx context.Context, userID string) (View, error)
}

type Handler struct {
	service source
}

func NewHandler(service source) *Handler { return &Handler{service: service} }

var httpErrors = []struct {
	err    error
	status int
	code   string
}{
	{ErrInvalidNickname, http.StatusBadRequest, "invalid_nickname"},
	{ErrFaceitNotFound, http.StatusNotFound, "faceit_not_found"},
	{ErrDisabled, http.StatusServiceUnavailable, "disabled"},
	{ErrRateLimited, http.StatusTooManyRequests, "rate_limited"},
	{ErrUnavailable, http.StatusServiceUnavailable, "faceit_unavailable"},
}

// respond devolve body com status, ou traduz o erro (o resto vira 500, com
// o detalhe só no log).
func respond(c *gin.Context, body any, err error) {
	if err == nil {
		c.JSON(http.StatusOK, body)
		return
	}
	for _, e := range httpErrors {
		if errors.Is(err, e.err) {
			c.JSON(e.status, gin.H{"error": e.err.Error(), "code": e.code})
			return
		}
	}
	log.Printf("[cs2] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "erro interno"})
}

func userID(c *gin.Context) string { return c.GetString("userID") }

func (h *Handler) View(c *gin.Context) {
	v, err := h.service.View(c.Request.Context(), userID(c))
	respond(c, v, err)
}

func (h *Handler) Link(c *gin.Context) {
	var in LinkInput
	if err := c.ShouldBindJSON(&in); err != nil {
		respond(c, nil, ErrInvalidNickname)
		return
	}
	v, err := h.service.Link(c.Request.Context(), userID(c), in)
	respond(c, v, err)
}

func (h *Handler) Unlink(c *gin.Context) {
	v, err := h.service.Unlink(c.Request.Context(), userID(c))
	respond(c, v, err)
}
