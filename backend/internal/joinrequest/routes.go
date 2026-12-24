package joinrequest

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Pedidos por pessoa: 10 por hora, contra quem sai pedindo em todo o rank.
const (
	requestsPerHour = 10
	requestsMaxKeys = 10000
)

func Routes(router *gin.RouterGroup, h *Handler, authMiddleware, requireVerified gin.HandlerFunc) {
	limiter := ratelimit.New(requestsPerHour, time.Hour, requestsMaxKeys)
	router.GET("/join-requests/counts", authMiddleware, h.Counts)
	servers := router.Group("/servers")
	servers.Use(authMiddleware)
	servers.GET("/:id/join-request", h.Status)
	servers.POST("/:id/join-request", requireVerified, ratelimit.ByUser(limiter, "too many requests"), h.Request)
	servers.DELETE("/:id/join-request", h.Cancel)
	servers.GET("/:id/join-requests", h.List)
	servers.POST("/:id/join-requests/:requestId/approve", h.Approve)
	servers.POST("/:id/join-requests/:requestId/decline", h.Decline)
}
