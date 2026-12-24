package auth

import (
	"context"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

// punishmentReader: a punição valendo de uma conta, pronta para o JSON (nil = nenhuma).
type punishmentReader func(ctx context.Context, userID string) (any, error)

// WithPunishments: o login de quem está suspenso conta o motivo e o prazo (ADR 0132).
func (h *Handler) WithPunishments(read punishmentReader) *Handler {
	h.punishments = read
	return h
}

// respondSuspended só roda depois da senha certa: o motivo não chega a quem
// não é dono da conta.
func (h *Handler) respondSuspended(c *gin.Context, userID string) {
	body := gin.H{"error": "conta suspensa", "code": "account_suspended"}
	if h.punishments != nil {
		p, err := h.punishments(c.Request.Context(), userID)
		if err != nil {
			log.Printf("[auth] ler a punição de %s: %v", userID, err)
		} else if p != nil {
			body["punishment"] = p
		}
	}
	c.JSON(http.StatusForbidden, body)
}
