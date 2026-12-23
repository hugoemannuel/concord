package festa

import (
	"context"
	"errors"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

// source: o que o handler usa do Service.
type source interface {
	List(ctx context.Context, userID string) (ListView, error)
	MarkSeen(ctx context.Context, userID, festaID string) (SeenView, error)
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
	{ErrNotFound, http.StatusNotFound, "not_found"},
	{ErrClosed, http.StatusConflict, "closed"},
}

// respond devolve body, ou traduz o erro (o resto vira 500, com o detalhe só
// no log).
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
	log.Printf("[festa] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "erro interno"})
}

// refuseGuest: o visitante (token de call) não tem conta para guardar o visto.
func refuseGuest(c *gin.Context) {
	if c.GetBool("guest") {
		respond(c, nil, ErrNotEligible)
		c.Abort()
	}
}

func (h *Handler) List(c *gin.Context) {
	view, err := h.service.List(c.Request.Context(), c.GetString("userID"))
	respond(c, view, err)
}

func (h *Handler) MarkSeen(c *gin.Context) {
	view, err := h.service.MarkSeen(c.Request.Context(), c.GetString("userID"), c.Param("id"))
	respond(c, view, err)
}
