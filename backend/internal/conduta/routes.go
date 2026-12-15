package conduta

import "github.com/gin-gonic/gin"

// Routes: registro de má conduta (ADR 0100). O serviço confere a permissão de
// cada rota; as rotas antigas de banir e expulsar (internal/server) não mudam.
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	servers := router.Group("/servers", authMiddleware)
	servers.POST("/:id/conduta/bans", h.Ban)
	servers.POST("/:id/conduta/kicks", h.Kick)
	servers.GET("/:id/conduta", h.List)
	servers.DELETE("/:id/conduta/:recordId", h.Withdraw)
	servers.GET("/:id/conduta/provas/:proofId", h.Proof)
	servers.GET("/:id/join-requests/:requestId/conduta", h.RequestHistory)
}
