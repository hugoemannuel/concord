package messagepurge

import "github.com/gin-gonic/gin"

// Routes: /users/me/message-purge (autenticadas).
func Routes(api *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	g := api.Group("/users/me/message-purge", authMiddleware)
	g.GET("/targets", h.Targets)
	g.GET("/count", h.Count)
	g.GET("/progress", h.Progress)
	g.POST("", h.Start)
}
