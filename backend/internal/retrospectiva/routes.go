package retrospectiva

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Pedidos por pessoa por minuto: o app pede a janela ao abrir e os números uma
// vez por exibição.
const requestsPerMinute = 30

// Routes: todas com login. auth é o memberOrGuest: o visitante recebe 403
// not_eligible, como nos presentes de Natal.
func Routes(router *gin.RouterGroup, h *Handler, auth gin.HandlerFunc) {
	limit := ratelimit.ByUser(ratelimit.New(requestsPerMinute, time.Minute, 10000), "muitos pedidos, espere um pouco")
	g := router.Group("/retrospectiva", auth, refuseGuest, limit)
	g.GET("", h.Get)
	g.GET("/janela", h.Window)
}
