package apoio

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

const limiterMaxKeys = 10000

// Routes: a campanha exige login; o webhook não (o Mercado Pago chama), mas
// só vale com a assinatura certa. Gerar Pix e o webhook têm limite por IP.
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	donate := ratelimit.ByIP(ratelimit.New(10, time.Minute, limiterMaxKeys), "muitos Pix gerados, espere um pouco")
	hook := ratelimit.ByIP(ratelimit.New(120, time.Minute, limiterMaxKeys), "muitas notificações")
	// A janela confere o Pix a cada 5 s (12/min); folga para várias abas.
	check := ratelimit.ByIP(ratelimit.New(60, time.Minute, limiterMaxKeys), "muitas consultas, espere um pouco")

	router.POST("/apoio/webhook/mercadopago", hook, h.Webhook)
	g := router.Group("/apoio", authMiddleware)
	g.GET("", h.View)
	g.POST("/doacoes", donate, h.Donate)
	g.GET("/doacoes/:id", check, h.Charge)
}
