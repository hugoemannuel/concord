package oficial

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Cada entrada avisa o servidor inteiro: sair e voltar sem parar tem limite.
const (
	joinsPerHour   = 10
	limiterMaxKeys = 10000
)

// Routes: /official-server fica fora de /servers para não disputar com /servers/:id.
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	joins := ratelimit.ByUser(ratelimit.New(joinsPerHour, time.Hour, limiterMaxKeys), "muitas entradas seguidas, espere um pouco")
	official := router.Group("/official-server", authMiddleware)
	official.GET("", h.Get)
	official.POST("/join", joins, h.Join)
	official.POST("/intro", h.Intro)
}
