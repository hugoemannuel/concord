package salinhasemjogo

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// Settings: GET /servers/:id/salinhas-em-jogo → {enabled, post_channel_id}.
func (h *Handler) Settings(c *gin.Context) {
	serverID, userID, ok := idAndUser(c)
	if !ok {
		return
	}
	st, err := h.svc.Settings(c.Request.Context(), userID, serverID)
	respond(c, http.StatusOK, st, err)
}

// SetSettings: PUT /servers/:id/salinhas-em-jogo {enabled?, post_channel_id?}.
// post_channel_id "" volta ao padrão (o primeiro canal de texto).
func (h *Handler) SetSettings(c *gin.Context) {
	serverID, userID, ok := idAndUser(c)
	if !ok {
		return
	}
	var body struct {
		Enabled       *bool   `json:"enabled"`
		PostChannelID *string `json:"post_channel_id"`
	}
	if err := c.ShouldBindJSON(&body); err != nil || (body.Enabled == nil && body.PostChannelID == nil) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido", "code": "invalid"})
		return
	}
	ctx := c.Request.Context()
	if body.PostChannelID != nil {
		if err := h.svc.SetPostChannel(ctx, userID, serverID, *body.PostChannelID); err != nil {
			respond(c, 0, nil, err)
			return
		}
	}
	if body.Enabled != nil {
		if err := h.svc.SetOptIn(ctx, userID, serverID, *body.Enabled); err != nil {
			respond(c, 0, nil, err)
			return
		}
	}
	st, err := h.svc.Settings(ctx, userID, serverID)
	respond(c, http.StatusOK, st, err)
}

// Kick: DELETE /salinhas/:id/team/:userId (tirar alguém do time).
func (h *Handler) Kick(c *gin.Context) {
	id, userID, ok := matchAndUser(c)
	if !ok {
		return
	}
	target := c.Param("userId")
	if _, err := uuid.Parse(target); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "id inválido", "code": "invalid"})
		return
	}
	respond(c, http.StatusNoContent, nil, h.svc.Kick(c.Request.Context(), userID, id, target))
}
