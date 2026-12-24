package botapp

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Criar e apagar em laço não enche o banco: por pessoa, por hora.
const (
	createsPerHour = 20
	limiterKeys    = 10000
)

func Routes(router *gin.RouterGroup, h *Handler, authMiddleware, requireVerified gin.HandlerFunc) {
	creates := ratelimit.ByUser(ratelimit.New(createsPerHour, time.Hour, limiterKeys), "muitos bots criados, espere um pouco")
	bots := router.Group("/bots", authMiddleware)
	bots.GET("", h.List)
	bots.POST("", requireVerified, creates, h.Create)
	bots.GET("/directory", h.Directory)
	bots.GET("/directory/pending", h.Pending)

	me := bots.Group("/@me", OnlyBot)
	me.GET("", h.Me)
	me.PATCH("", h.UpdateMe)
	me.GET("/servers", h.MyServers)

	bots.GET("/:botId", h.Get)
	bots.PATCH("/:botId", h.Update)
	bots.DELETE("/:botId", h.Delete)
	bots.GET("/:botId/servers", h.Targets)
	bots.POST("/:botId/token", h.NewToken)
	bots.POST("/:botId/avatar", h.UploadImage(Avatar))
	bots.DELETE("/:botId/avatar", h.DeleteImage(Avatar))
	bots.POST("/:botId/banner", h.UploadImage(Banner))
	bots.DELETE("/:botId/banner", h.DeleteImage(Banner))
	bots.POST("/:botId/listing", h.RequestListing)
	bots.DELETE("/:botId/listing", h.WithdrawListing)
	bots.PATCH("/:botId/listing/review", h.Review)

	servers := router.Group("/servers", authMiddleware)
	servers.GET("/:id/bots", h.Installed)
	servers.PUT("/:id/bots/:botId", h.Install)
	servers.DELETE("/:id/bots/:botId", h.Uninstall)
}
