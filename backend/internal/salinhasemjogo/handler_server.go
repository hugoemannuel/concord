package salinhasemjogo

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// ListServer: GET /servers/:id/salinhas-internas.
func (h *Handler) ListServer(c *gin.Context) {
	serverID, userID, ok := matchAndUser(c)
	if !ok {
		return
	}
	list, err := h.svc.ListServer(c.Request.Context(), userID, serverID)
	respond(c, http.StatusOK, list, err)
}
