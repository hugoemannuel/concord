package namevote

import "github.com/gin-gonic/gin"

// Routes: tudo exige login. Remover sugestão é do time tech (o serviço confere).
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	g := router.Group("/name-vote", authMiddleware)
	g.GET("", h.View)
	g.POST("/suggestions", h.Suggest)
	g.DELETE("/suggestions/:id", h.Remove)
	g.PUT("/vote", h.Vote)
	g.DELETE("/vote", h.Unvote)
	g.POST("/invite", h.Invite)
}
