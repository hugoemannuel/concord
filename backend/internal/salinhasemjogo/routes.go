package salinhasemjogo

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Publicações por pessoa: 10 por hora (além do limite de 3 abertas).
const (
	publishPerHour = 10
	publishMaxKeys = 10000
)

func Routes(router *gin.RouterGroup, h *Handler, authMiddleware, requireVerified gin.HandlerFunc) {
	limiter := ratelimit.New(publishPerHour, time.Hour, publishMaxKeys)
	g := router.Group("/salinhas")
	g.Use(authMiddleware)
	g.GET("", h.List)
	g.GET("/:id", h.Get)
	g.POST("", requireVerified, ratelimit.ByUser(limiter, "too many requests"), h.Publish)
	g.DELETE("/:id", h.Cancel)
	g.POST("/:id/seats", requireVerified, h.Claim)
	g.DELETE("/:id/seats/me", h.Release)
	g.POST("/:id/challenge", requireVerified, h.AcceptChallenge)
	g.DELETE("/:id/challenge", h.UndoChallenge)
	g.DELETE("/:id/team/:userId", h.Kick)

	servers := router.Group("/servers")
	servers.Use(authMiddleware)
	servers.GET("/:id/salinhas-em-jogo", h.Settings)
	servers.PUT("/:id/salinhas-em-jogo", h.SetSettings)
}
