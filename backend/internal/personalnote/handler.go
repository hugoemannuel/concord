package personalnote

import (
	"context"
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type Handler struct{ service *Service }

func NewHandler(service *Service) *Handler { return &Handler{service: service} }

// Nicknames: GET /users/me/friend-nicknames.
func (h *Handler) Nicknames(c *gin.Context) {
	ownerID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	list, err := h.service.Nicknames(c.Request.Context(), ownerID)
	respond(c, list, err)
}

// Note: GET /users/:id/personal-note.
func (h *Handler) Note(c *gin.Context) {
	ownerID, targetID, ok := pair(c)
	if !ok {
		return
	}
	note, err := h.service.Note(c.Request.Context(), ownerID, targetID)
	respond(c, gin.H{"note": note}, err)
}

// SetNote: PUT /users/:id/personal-note {"note": "..."} (vazia tira).
func (h *Handler) SetNote(c *gin.Context) {
	h.set(c, "note", h.service.SetNote)
}

// SetNickname: PUT /users/:id/friend-nickname {"nickname": "..."} (vazio tira).
func (h *Handler) SetNickname(c *gin.Context) {
	h.set(c, "nickname", h.service.SetNickname)
}

// set lê o campo do corpo (obrigatório, para um corpo errado não apagar nada),
// grava e devolve como ficou.
func (h *Handler) set(c *gin.Context, field string, save func(ctx context.Context, ownerID, targetID, raw string) (string, error)) {
	ownerID, targetID, ok := pair(c)
	if !ok {
		return
	}
	var input map[string]*string
	if err := c.ShouldBindJSON(&input); err != nil || input[field] == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": field + " is required", "code": "invalid"})
		return
	}
	saved, err := save(c.Request.Context(), ownerID, targetID, *input[field])
	respond(c, gin.H{field: saved}, err)
}

// pair: quem chama (sempre da sessão) e a pessoa da rota.
func pair(c *gin.Context) (ownerID, targetID string, ok bool) {
	ownerID, ok = authctx.UserID(c)
	if !ok {
		return "", "", false
	}
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid id", "code": "invalid"})
		return "", "", false
	}
	return ownerID, id.String(), true
}

var problems = []struct {
	err    error
	status int
	code   string
}{
	{ErrSelf, http.StatusBadRequest, "self"},
	{ErrInvalidNickname, http.StatusBadRequest, "invalid_nickname"},
	{ErrInvalidNote, http.StatusBadRequest, "invalid_note"},
	{ErrUserNotFound, http.StatusNotFound, "user_not_found"},
	{ErrNotFriends, http.StatusConflict, "not_friends"},
	{ErrLimit, http.StatusConflict, "limit"},
}

func respond(c *gin.Context, body any, err error) {
	if err == nil {
		c.JSON(http.StatusOK, body)
		return
	}
	for _, p := range problems {
		if errors.Is(err, p.err) {
			c.JSON(p.status, gin.H{"error": p.err.Error(), "code": p.code})
			return
		}
	}
	// O erro do banco traz só a operação: o texto da nota nunca vai para o log.
	log.Printf("[personalnote] %v", err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error", "code": "internal"})
}
