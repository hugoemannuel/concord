package creditos

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// maxSeenIDs: quantos presentes um pedido de "visto" marca de uma vez.
const maxSeenIDs = 100

// UnseenGifts: GET /creditos/presentes/novos → {gifts: [...]}.
func (h *Handler) UnseenGifts(c *gin.Context) {
	list, err := h.service.UnseenGifts(c.Request.Context(), userID(c))
	respond(c, http.StatusOK, gin.H{"gifts": list}, err)
}

// MarkGiftsSeen: POST /creditos/presentes/vistos {ids: [...]} → 204.
func (h *Handler) MarkGiftsSeen(c *gin.Context) {
	var in struct {
		IDs []int64 `json:"ids"`
	}
	if err := c.ShouldBindJSON(&in); err != nil || len(in.IDs) > maxSeenIDs {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido", "code": "invalid_request"})
		return
	}
	if err := h.service.MarkGiftsSeen(c.Request.Context(), userID(c), in.IDs); err != nil {
		respond(c, 0, nil, err)
		return
	}
	c.Status(http.StatusNoContent)
}
