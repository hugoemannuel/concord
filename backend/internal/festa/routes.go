package festa

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// requestsPerMinute por pessoa: o app lê a lista ao entrar e ao voltar da
// queda, e marca cada festa uma vez.
const requestsPerMinute = 30

// Routes: com login. auth é o memberOrGuest: o visitante de call recebe 403
// not_eligible, e não o guest_forbidden do login comum.
func Routes(router *gin.RouterGroup, h *Handler, auth gin.HandlerFunc) {
	limit := ratelimit.ByUser(ratelimit.New(requestsPerMinute, time.Minute, 10000), "muitos pedidos, espere um pouco")
	g := router.Group("/festas", auth, refuseGuest, limit)
	g.GET("", h.List)
	g.POST("/:id/vista", h.MarkSeen)
}
