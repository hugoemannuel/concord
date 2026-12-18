package natal

import (
	"context"
	"errors"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

// source: o que o handler usa do Service.
type source interface {
	Status(ctx context.Context, userID string) (Status, error)
	Leva(ctx context.Context, userID string) (Leva, error)
	Pegar(ctx context.Context, userID, id string) (Caught, error)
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
	{ErrNotEligible, http.StatusForbidden, "not_eligible"},
	{ErrClosed, http.StatusConflict, "closed"},
	{ErrNotFound, http.StatusNotFound, "not_found"},
}

// respond devolve body, ou traduz o erro (too_soon leva retry_in; o resto
// vira 500, com o detalhe só no log).
func respond(c *gin.Context, body any, err error) {
	if err == nil {
		c.JSON(http.StatusOK, body)
		return
	}
	var soon *TooSoonError
	if errors.As(err, &soon) {
		c.JSON(http.StatusTooManyRequests, gin.H{"error": err.Error(), "code": "too_soon", "retry_in": soon.RetryIn})
		return
	}
	for _, e := range httpErrors {
		if errors.Is(err, e.err) {
			c.JSON(e.status, gin.H{"error": e.err.Error(), "code": e.code})
			return
		}
	}
	log.Printf("[natal] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "erro interno"})
}

// refuseGuest: o visitante (token de call, memberOrGuest) não pega presente.
func refuseGuest(c *gin.Context) {
	if c.GetBool("guest") {
		respond(c, nil, ErrNotEligible)
		c.Abort()
	}
}

func userID(c *gin.Context) string { return c.GetString("userID") }

func (h *Handler) Status(c *gin.Context) {
	st, err := h.service.Status(c.Request.Context(), userID(c))
	respond(c, st, err)
}

func (h *Handler) Leva(c *gin.Context) {
	leva, err := h.service.Leva(c.Request.Context(), userID(c))
	respond(c, leva, err)
}

func (h *Handler) Pegar(c *gin.Context) {
	got, err := h.service.Pegar(c.Request.Context(), userID(c), c.Param("id"))
	respond(c, got, err)
}
