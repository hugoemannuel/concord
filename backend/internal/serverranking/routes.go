package serverranking

import "github.com/gin-gonic/gin"

// Routes: /server-ranking fica fora de /servers para não disputar com /servers/:id.
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	router.GET("/server-ranking", authMiddleware, h.Ranking)
	servers := router.Group("/servers")
	servers.Use(authMiddleware)
	servers.GET("/:id/ranking-visibility", h.GetVisibility)
	servers.PUT("/:id/ranking-visibility", h.SetVisibility)
}
