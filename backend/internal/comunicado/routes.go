package comunicado

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// sendsPerMinute: envios (teste ou de verdade) por pessoa do time, por minuto.
const sendsPerMinute = 10

// Routes: fora de /api (sem sessão: quem chama está na VPS, com o token).
func Routes(router *gin.Engine, h *Handler) {
	router.POST(Path, h.Send)
}

// AdminRoutes: a aba do painel, em /api/admin/comunicados. requireTeam é a
// trava do painel (admin.RequireTeam): só o time tech passa.
func AdminRoutes(api *gin.RouterGroup, h *AdminHandler, authMiddleware, requireTeam gin.HandlerFunc) {
	limit := ratelimit.ByUser(ratelimit.New(sendsPerMinute, time.Minute, 100), "muitos envios, espere um pouco")
	g := api.Group(AdminPath, authMiddleware, requireTeam)
	g.GET("", h.Overview)
	g.GET("/andamento", h.Progress)
	g.GET("/contas", h.Accounts)
	g.POST("/teste", limit, h.Test)
	g.POST("", limit, h.Send)
}
