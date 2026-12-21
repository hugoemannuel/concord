package call

import (
	"context"
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// Trocar de canal de voz: o app sai da call atual antes de entrar na outra. Ele
// pergunta antes se entraria, para não ficar sem nenhuma por causa de um canal
// cheio ou 18+. É só uma prévia: quem decide é a entrada (seatLocked).

// CheckJoin: o motivo de userID não entrar agora no canal (nil = entraria). Sala
// trancada não conta: quem chega nela bate na porta.
func (s *Service) CheckJoin(ctx context.Context, channelID, userID string) error {
	ch, err := s.findChannel(ctx, channelID)
	if err != nil {
		return ErrNotFound
	}
	if err := s.requireConnect(ctx, ch.ID, userID); err != nil {
		return err
	}
	call, err := s.FindActiveByScope(TypeChannel, ch.ID)
	if err != nil {
		return nil // ninguém na voz: tem vaga
	}
	return s.requireRoom(ctx, call.ID, userID)
}

// CanJoin: GET /calls/can-join?channel_id=. 204 ou o mesmo erro do POST /calls.
func (h *Handler) CanJoin(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	if err := h.service.CheckJoin(c.Request.Context(), c.Query("channel_id"), userID); err != nil {
		respondStart(c, nil, err)
		return
	}
	c.Status(http.StatusNoContent)
}
