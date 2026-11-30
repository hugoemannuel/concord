package namevote

import (
	"context"
	"errors"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

type source interface {
	View(ctx context.Context, userID string) (View, error)
	Suggest(ctx context.Context, userID, raw string) (SuggestResult, error)
	Vote(ctx context.Context, userID, suggestionID string) (View, error)
	Unvote(ctx context.Context, userID string) (View, error)
	Remove(ctx context.Context, userID, suggestionID string) (View, error)
}

type Handler struct {
	service source
}

func NewHandler(service source) *Handler { return &Handler{service: service} }

// httpErrors: status e código de cada erro do domínio.
var httpErrors = []struct {
	err    error
	status int
	code   string
}{
	{ErrDisabled, http.StatusNotFound, "disabled"},
	{ErrClosed, http.StatusConflict, "closed"},
	{ErrLimit, http.StatusConflict, "limit"},
	{ErrInvalidName, http.StatusBadRequest, "invalid_name"},
	{ErrNotFound, http.StatusNotFound, "not_found"},
	{ErrForbidden, http.StatusForbidden, "forbidden"},
}

// respond devolve body com status ok, ou traduz o erro (o resto vira 500).
func respond(c *gin.Context, status int, body any, err error) {
	if err == nil {
		c.JSON(status, body)
		return
	}
	for _, e := range httpErrors {
		if errors.Is(err, e.err) {
			c.JSON(e.status, gin.H{"error": e.err.Error(), "code": e.code})
			return
		}
	}
	log.Printf("[namevote] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "erro interno"})
}

func userID(c *gin.Context) string { return c.GetString("userID") }

func (h *Handler) View(c *gin.Context) {
	v, err := h.service.View(c.Request.Context(), userID(c))
	respond(c, http.StatusOK, v, err)
}

func (h *Handler) Suggest(c *gin.Context) {
	var in struct {
		Name string `json:"name"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido"})
		return
	}
	res, err := h.service.Suggest(c.Request.Context(), userID(c), in.Name)
	respond(c, http.StatusCreated, res, err)
}

func (h *Handler) Vote(c *gin.Context) {
	var in struct {
		SuggestionID string `json:"suggestion_id" binding:"required"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido"})
		return
	}
	v, err := h.service.Vote(c.Request.Context(), userID(c), in.SuggestionID)
	respond(c, http.StatusOK, v, err)
}

func (h *Handler) Unvote(c *gin.Context) {
	v, err := h.service.Unvote(c.Request.Context(), userID(c))
	respond(c, http.StatusOK, v, err)
}

func (h *Handler) Remove(c *gin.Context) {
	v, err := h.service.Remove(c.Request.Context(), userID(c), c.Param("id"))
	respond(c, http.StatusOK, v, err)
}
