package natal

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Pedidos por pessoa por minuto: o ritmo normal é uma leva a cada 2 a 5 min
// e um pegar por presente; o limite só segura quem martela ids.
const requestsPerMinute = 60

// Routes: todas com login. auth é o memberOrGuest: o visitante recebe 403
// not_eligible (e não o guest_forbidden do login comum), como o bot.
func Routes(router *gin.RouterGroup, h *Handler, auth gin.HandlerFunc) {
	limit := ratelimit.ByUser(ratelimit.New(requestsPerMinute, time.Minute, 10000), "muitos pedidos, espere um pouco")
	g := router.Group("/natal/presentes", auth, refuseGuest, limit)
	g.GET("", h.Status)
	g.POST("/leva", h.Leva)
	g.POST("/:id/pegar", h.Pegar)
}
