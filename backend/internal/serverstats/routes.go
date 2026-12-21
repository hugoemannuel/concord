package serverstats

import "github.com/gin-gonic/gin"

func Routes(router *gin.RouterGroup, handler *Handler, authMiddleware gin.HandlerFunc) {
	router.GET("/servers/:id/stats", authMiddleware, handler.Get)
}
