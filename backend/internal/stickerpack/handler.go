package stickerpack

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

type Handler struct {
	packs *Packs
}

func NewHandler(packs *Packs) *Handler {
	return &Handler{packs: packs}
}

// List: os pacotes na temporada. É uma rota própria, e não um grupo a mais em
// GET /stickers, porque os apps instalados leem aquela lista como servidores.
func (h *Handler) List(c *gin.Context) {
	c.JSON(http.StatusOK, h.packs.Available())
}

func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	router.GET("/stickers/packs", authMiddleware, h.List)
}
