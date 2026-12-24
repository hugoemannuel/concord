package plugin

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// Review: PATCH /plugins/:pluginId/review
func (h *Handler) Review(c *gin.Context) {
	var body struct {
		Status Status  `json:"status"`
		Note   *string `json:"note"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "corpo da requisição inválido", "code": "invalid_body"})
		return
	}
	p, err := h.Reviews.Review(c.Request.Context(), c.GetString("userID"), c.Param("pluginId"), body.Status, body.Note)
	respond(c, http.StatusOK, p, err)
}
