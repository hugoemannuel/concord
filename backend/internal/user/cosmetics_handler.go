package user

import (
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// Rotas da faixa e da moldura: a faixa ainda usa upload; a moldura usa o
// catálogo fechado de presets (#molduras-preset).

func (h *ProfileHandler) UploadNameplate(c *gin.Context) { h.upload(c, h.service.SetNameplate) }
func (h *ProfileHandler) DeleteNameplate(c *gin.Context) { h.remove(c, h.service.SetNameplate) }

// SetDecoration recebe {"preset_id": "<id>" | null}.
func (h *ProfileHandler) SetDecoration(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	var input struct {
		PresetID *string `json:"preset_id"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}
	u, err := h.service.SetDecoration(c.Request.Context(), userID, input.PresetID)
	if err != nil {
		respondProfileError(c, err)
		return
	}
	c.JSON(http.StatusOK, ownAccount(c, u))
}

func (h *ProfileHandler) DeleteDecoration(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	u, err := h.service.SetDecoration(c.Request.Context(), userID, nil)
	if err != nil {
		respondProfileError(c, err)
		return
	}
	c.JSON(http.StatusOK, ownAccount(c, u))
}

// SetNameplateMode recebe {"mode": "off" | "banner" | "custom"}.
func (h *ProfileHandler) SetNameplateMode(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	var input struct {
		Mode string `json:"mode"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}
	u, err := h.service.SetNameplateMode(c.Request.Context(), userID, input.Mode)
	if err != nil {
		respondProfileError(c, err)
		return
	}
	c.JSON(http.StatusOK, ownAccount(c, u))
}
