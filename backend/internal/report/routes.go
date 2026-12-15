package report

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

const (
	reportsPerHour = 10
	reportsMaxKeys = 10000
)

func Routes(router *gin.RouterGroup, h *Handler, authMiddleware, requireVerified gin.HandlerFunc) {
	limiter := ratelimit.New(reportsPerHour, time.Hour, reportsMaxKeys)

	reports := router.Group("/reports", authMiddleware)
	reports.POST("", requireVerified, ratelimit.ByUser(limiter, "muitas denúncias, espere um pouco"), h.Create)

	servers := router.Group("/servers", authMiddleware)
	servers.GET("/:id/reports", h.ListServer)
	servers.GET("/:id/reports/count", h.CountServer)
	servers.POST("/:id/reports/:reportId/resolve", h.ResolveServer)

	salinha := router.Group("/salinha/reports", authMiddleware)
	salinha.GET("", h.ListSalinha)
	salinha.GET("/summary", h.SummarySalinha)
	salinha.POST("/:reportId/resolve", h.ResolveSalinha)
}
