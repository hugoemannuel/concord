package personalnote

import "github.com/gin-gonic/gin"

func Routes(router *gin.RouterGroup, handler *Handler, authMiddleware gin.HandlerFunc) {
	users := router.Group("/users")
	users.Use(authMiddleware)
	{
		users.GET("/me/friend-nicknames", handler.Nicknames)
		users.PUT("/:id/friend-nickname", handler.SetNickname)
		users.GET("/:id/personal-note", handler.Note)
		users.PUT("/:id/personal-note", handler.SetNote)
	}
}
