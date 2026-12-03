package riot

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Routes: a conta da Riot de quem está logado. Vincular consulta a Riot:
// limite por IP para não gastar a cota da chave.
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	g := router.Group("/riot", authMiddleware)
	g.GET("/conta", h.View)
	g.PUT("/conta", ratelimit.ByIP(ratelimit.New(10, time.Minute, 10000), "muitas tentativas, espere um pouco"), h.Link)
	g.DELETE("/conta", h.Unlink)
}
