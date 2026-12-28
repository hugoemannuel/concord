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

// AdminRoutes: gestão de eventos no painel do time (/api/admin/xp-events).
func AdminRoutes(router *gin.RouterGroup, h *AdminHandler, authMiddleware, requireTeam gin.HandlerFunc) {
	g := router.Group("/admin/xp-events", authMiddleware, requireTeam)
	g.GET("", h.Overview)
	g.POST("", h.Create)
	g.PATCH("/:id", h.Update)
	g.DELETE("/:id", h.Cancel)
}
