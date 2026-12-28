package admin

import "github.com/gin-gonic/gin"

// Routes: tudo em /api/admin, só para o time (404 para o resto).
func Routes(api *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc, team *Team) {
	g := api.Group("/admin", authMiddleware, RequireTeam(team))
	g.GET("/acesso", h.Access)
	g.GET("/visao-geral", h.Overview)

	g.GET("/usuarios", h.SearchUsers)
	g.GET("/usuarios/:id", h.UserDetail)
	g.POST("/usuarios/:id/confirmar-email", h.ConfirmEmail)
	g.POST("/usuarios/:id/encerrar-sessoes", h.EndSessions)
	g.POST("/usuarios/:id/resetar-senha", h.ResetPassword)
	g.POST("/usuarios/:id/limpar-digitando", h.ClearTypingPhrase)
	g.PATCH("/usuarios/:id/username", h.ChangeUsername)
	g.PATCH("/usuarios/:id/nome", h.ChangeDisplayName)
	g.PATCH("/usuarios/:id/email", h.ChangeEmail)
	g.POST("/usuarios/:id/limpar-perfil", h.CleanProfile)
	g.POST("/usuarios/:id/suspender", h.Suspend)
	g.POST("/usuarios/:id/reativar", h.Reactivate)
	g.PUT("/usuarios/:id/fundador", h.GrantFounder)
	g.DELETE("/usuarios/:id/fundador", h.RevokeFounder)

	g.GET("/servidores", h.SearchServers)
	g.GET("/servidores/:id", h.ServerDetail)

	g.GET("/auditoria", h.Audit)
	g.GET("/auditoria/filtros", h.AuditFilters)
}
