package profilecopy

import "github.com/gin-gonic/gin"

func Routes(router *gin.RouterGroup, handler *Handler, authMiddleware gin.HandlerFunc) {
	router.POST("/users/me/profile/copy", authMiddleware, handler.Copy)
}
