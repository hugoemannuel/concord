package joinrequest

import "github.com/gin-gonic/gin"

// Routes: pedir não tem limite, nem por pessoa nem por servidor (decisão do dono,
// 2026-12-27). O que segura a repetição é ter um pedido pendente por servidor e a
// espera depois de uma recusa (DeclineCooldown).
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware, requireVerified gin.HandlerFunc) {
	router.GET("/join-requests/counts", authMiddleware, h.Counts)
	servers := router.Group("/servers")
	servers.Use(authMiddleware)
	servers.GET("/:id/join-request", h.Status)
	servers.POST("/:id/join-request", requireVerified, h.Request)
	servers.DELETE("/:id/join-request", h.Cancel)
	servers.GET("/:id/join-requests", h.List)
	servers.POST("/:id/join-requests/:requestId/approve", h.Approve)
	servers.POST("/:id/join-requests/:requestId/decline", h.Decline)
}
