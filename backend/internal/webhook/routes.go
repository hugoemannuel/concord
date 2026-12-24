package webhook

import "github.com/gin-gonic/gin"

// Routes: criar e cuidar dos webhooks, para quem tem Gerenciar servidor.
func Routes(api *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	api.GET("/channels/:channelId/webhooks", authMiddleware, h.ListChannel)
	api.POST("/channels/:channelId/webhooks", authMiddleware, h.Create)
	api.GET("/servers/:id/webhooks", authMiddleware, h.ListServer)
	api.PATCH("/webhooks/:id", authMiddleware, h.Update)
	api.DELETE("/webhooks/:id", authMiddleware, h.Delete)
	api.POST("/webhooks/:id/token", authMiddleware, h.RotateToken)
	api.POST("/webhooks/:id/avatar", authMiddleware, h.UploadAvatar)
	api.DELETE("/webhooks/:id/avatar", authMiddleware, h.DeleteAvatar)
}

// UseRoutes: quem tem o endereço manda mensagem, sem login.
func UseRoutes(api *gin.RouterGroup, h *UseHandler) {
	use := api.Group("/webhooks/:id/:token", hideToken)
	use.GET("", h.Info)
	use.POST("", h.Send)
	use.POST("/github", h.GitHub)
	use.PATCH("/messages/:messageId", h.Edit)
	use.DELETE("/messages/:messageId", h.Delete)
}
