package rankprivacy

import "github.com/gin-gonic/gin"

func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	me := router.Group("/users/me")
	me.Use(authMiddleware)
	me.GET("/rank-visibility", h.Get)
	me.PUT("/rank-visibility", h.Set)
}
