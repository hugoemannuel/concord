package invitelink

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Limites por pessoa, em memória: escolher nome em vários servidores para
// guardar, criar e revogar convite em laço e testar nomes sem parar.
const (
	nameWritesPerHour  = 20
	linkWritesPerHour  = 60
	nameChecksPerMin   = 60
	limiterMaxKeys     = 10000
	tooManyRequestsMsg = "too many requests"
)

// Routes registra o link próprio e os convites com validade.
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	perUser := func(limit int, window time.Duration) gin.HandlerFunc {
		return ratelimit.ByUser(ratelimit.New(limit, window, limiterMaxKeys), tooManyRequestsMsg)
	}
	servers := router.Group("/servers/:id", authMiddleware)
	servers.GET("/invite-name", h.GetName)
	servers.GET("/invite-name/check", perUser(nameChecksPerMin, time.Minute), h.CheckName)
	servers.PUT("/invite-name", perUser(nameWritesPerHour, time.Hour), h.SetName)
	servers.DELETE("/invite-name", h.ClearName)
	servers.GET("/invite-links", h.ListLinks)
	servers.POST("/invite-links", perUser(linkWritesPerHour, time.Hour), h.CreateLink)
	servers.DELETE("/invite-links/:linkId", h.DeleteLink)
}
