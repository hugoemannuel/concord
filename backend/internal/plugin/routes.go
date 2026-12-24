package plugin

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

const limitKeys = 10_000

// perUser: no máximo n pedidos por janela, por conta.
func perUser(n int, window time.Duration, message string) gin.HandlerFunc {
	return ratelimit.ByUser(ratelimit.New(n, window, limitKeys), message)
}

func Routes(router *gin.RouterGroup, h *Handler, authMiddleware, requireVerified gin.HandlerFunc) {
	// Sem login: quem abre é o iframe. Limite por IP, folgado para uma casa inteira.
	pages := router.Group("/plugin-pages", ratelimit.ByIP(ratelimit.New(600, time.Minute, limitKeys), "muitas páginas de plugin, espere um pouco"))
	pages.GET("/preview", h.PreviewShell)
	pages.GET("/preview/conteudo", h.PreviewPage)
	pages.GET("/:id", h.Shell)
	pages.GET("/:id/conteudo", h.LivePage)

	write := perUser(60, time.Hour, "muitas mudanças em plugins, espere um pouco")
	plugins := router.Group("/plugins", authMiddleware)
	plugins.GET("", h.List)
	plugins.POST("", requireVerified, write, h.Create)
	plugins.GET("/mine", h.Mine)
	plugins.POST("/preview", perUser(120, time.Minute, "muitas prévias, espere um pouco"), h.PutPreview)
	plugins.GET("/review", h.ReviewQueue)
	plugins.GET("/review/search", h.SearchAll)
	plugins.GET("/:pluginId", h.Get)
	plugins.PATCH("/:pluginId", requireVerified, h.Update)
	plugins.DELETE("/:pluginId", h.Delete)
	plugins.GET("/:pluginId/servers", h.Targets)
	plugins.GET("/:pluginId/versions", h.ListVersions)
	plugins.POST("/:pluginId/versions", requireVerified, write, h.Publish)
	plugins.GET("/:pluginId/versions/:version", h.GetVersion)
	plugins.POST("/:pluginId/listing", requireVerified, write, h.RequestListing)
	plugins.DELETE("/:pluginId/listing", h.CancelListing)
	plugins.PATCH("/:pluginId/review", h.Review)
	plugins.POST("/:pluginId/reports", requireVerified, perUser(10, time.Hour, "muitas denúncias, espere um pouco"), h.Report)
	plugins.POST("/:pluginId/reports/resolve", h.ResolveReports)

	servers := router.Group("/servers/:id/plugins", authMiddleware)
	servers.GET("", h.ListServer)
	servers.PUT("/:pluginId", h.Install)
	servers.DELETE("/:pluginId", h.Uninstall)
	servers.PUT("/:pluginId/me", h.SetEnabled)

	// Gravar trava o plugin e soma o que ele guarda: limite menor que o de ler.
	tooMany := "o plugin está usando o armazenamento rápido demais"
	servers.GET("/:pluginId/storage/:key", perUser(300, time.Minute, tooMany), h.ReadStorage)
	servers.PUT("/:pluginId/storage/:key", perUser(90, time.Minute, tooMany), h.WriteStorage)
	servers.DELETE("/:pluginId/storage/:key", perUser(90, time.Minute, tooMany), h.DeleteStorage)
}
