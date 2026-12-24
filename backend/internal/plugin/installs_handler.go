package plugin

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// ListServer: GET /servers/:id/plugins
func (h *Handler) ListServer(c *gin.Context) {
	list, err := h.Installs.ServerPlugins(c.Request.Context(), c.Param("id"), c.GetString("userID"))
	respond(c, http.StatusOK, list, err)
}

// Install: PUT /servers/:id/plugins/:pluginId
func (h *Handler) Install(c *gin.Context) {
	err := h.Installs.Install(c.Request.Context(), c.Param("id"), c.GetString("userID"), c.Param("pluginId"))
	respondEmpty(c, err)
}

// Uninstall: DELETE /servers/:id/plugins/:pluginId
func (h *Handler) Uninstall(c *gin.Context) {
	err := h.Installs.Uninstall(c.Request.Context(), c.Param("id"), c.GetString("userID"), c.Param("pluginId"))
	respondEmpty(c, err)
}

// SetEnabled: PUT /servers/:id/plugins/:pluginId/me
func (h *Handler) SetEnabled(c *gin.Context) {
	var body struct {
		Enabled bool `json:"enabled"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "corpo da requisição inválido", "code": "invalid_body"})
		return
	}
	err := h.Installs.SetEnabled(c.Request.Context(), c.Param("id"), c.GetString("userID"), c.Param("pluginId"), body.Enabled)
	respondEmpty(c, err)
}
