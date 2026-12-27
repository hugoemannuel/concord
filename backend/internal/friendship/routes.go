package friendship

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// requestsPerHour: folga para quem chega com a turma toda, e um teto para quem
// pediria amizade ao servidor oficial inteiro (cada pedido avisa a pessoa).
const requestsPerHour = 40

func FriendRoutes(router *gin.RouterGroup, handler *Handler, authMiddleware gin.HandlerFunc) {
	friends := router.Group("/friends")
	friends.Use(authMiddleware)
	{
		limit := ratelimit.ByUser(ratelimit.New(requestsPerHour, time.Hour, 20000), "muitos pedidos de amizade seguidos, espere um pouco")
		friends.POST("/request", limit, handler.SendRequest)
		friends.DELETE("/request/:username", handler.CancelRequest)
		friends.GET("", handler.ListFriends)
		friends.GET("/", handler.ListFriends)
		friends.GET("/pending", handler.ListPending)
		friends.GET("/blocked", handler.ListBlocked)
		friends.PUT("/:username/accept", handler.AcceptRequest)
		friends.PUT("/:username/decline", handler.DeclineRequest)
		friends.DELETE("/:username", handler.RemoveFriend)
	}

	users := router.Group("/users")
	users.Use(authMiddleware)
	{
		users.GET("/:id/relationship", handler.Relationship)
		users.PUT("/:id/block", handler.Block)
		users.DELETE("/:id/block", handler.Unblock)
	}
}
