package riot

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Limites de PUT /riot/conta (cada um consulta a Riot).
const (
	linksPerIP   = 10
	linksPerUser = 5
	limitMessage = "muitas tentativas, espere um pouco"
)

// Routes: a conta da Riot de quem está logado. Vincular consulta a Riot:
// limite por IP e por pessoa para não gastar a cota da chave.
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	g := router.Group("/riot", authMiddleware)
	g.GET("/conta", h.View)
	g.PUT("/conta",
		ratelimit.ByIP(ratelimit.New(linksPerIP, time.Minute, 10000), limitMessage),
		ratelimit.ByUser(ratelimit.New(linksPerUser, time.Minute, 10000), limitMessage),
		h.Link)
	g.DELETE("/conta", h.Unlink)
}
