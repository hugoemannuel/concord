package xpevent

import "github.com/gin-gonic/gin"

// Routes: ver o ativo é de quem está logado; disparar e cancelar, do time tech
// (o handler confere).
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	g := router.Group("/xp-events", authMiddleware)
	g.GET("/active", h.Active)
	g.POST("", h.Start)
	g.DELETE("/active", h.Cancel)
}
