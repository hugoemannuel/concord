package creditos

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

const limiterMaxKeys = 10000

func perMinute(n int, message string) gin.HandlerFunc {
	return ratelimit.ByIP(ratelimit.New(n, time.Minute, limiterMaxKeys), message)
}

// Routes: saldo, extrato e recarga exigem login; os webhooks não (os
// provedores chamam), mas só valem com a assinatura certa. Criar e
// cancelar recarga, enviar do saldo, consultar e os webhooks têm limite por IP. Fora da prévia do
// time, só GET /creditos (desligado) e GET /creditos/presentes/novos (lista
// vazia: o app pede depois de todo login) respondem; o resto, 404.
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	router.POST("/creditos/webhook/stripe", perMinute(300, "muitas notificações"), h.StripeWebhook)
	router.POST("/creditos/webhook/nowpayments", perMinute(300, "muitas notificações"), h.NowPaymentsWebhook)
	g := router.Group("/creditos", authMiddleware)
	g.GET("", h.View)
	g.GET("/presentes/novos", perMinute(60, "muitas consultas, espere um pouco"), h.UnseenGifts)
	g = g.Group("", h.requireVisible)
	g.POST("/presentes/vistos", perMinute(60, "muitas consultas, espere um pouco"), h.MarkGiftsSeen)
	g.GET("/lancamentos", h.Entries)
	g.GET("/cripto/moedas", perMinute(60, "muitas consultas, espere um pouco"), h.Coins)
	g.POST("/recargas", perMinute(10, "muitas recargas criadas, espere um pouco"), h.CreateTopUp)
	g.POST("/transferencias", perMinute(10, "muitas transferências, espere um pouco"), h.Transfer)
	// A janela confere a recarga a cada 5 s (12/min); folga para várias abas.
	g.GET("/recargas/:id", perMinute(60, "muitas consultas, espere um pouco"), h.TopUp)
	g.POST("/recargas/:id/cancelar", perMinute(30, "muitos cancelamentos, espere um pouco"), h.CancelTopUp)
}
