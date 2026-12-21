package boasvindas

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Limites por pessoa, em memória: cada gravação refaz as permissões do servidor.
const (
	configWritesPerHour = 120
	answerWritesPerMin  = 30
	limiterMaxKeys      = 10000
	tooManyRequestsMsg  = "too many requests"
)

// Routes registra as boas-vindas do servidor.
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	perUser := func(limit int, window time.Duration) gin.HandlerFunc {
		return ratelimit.ByUser(ratelimit.New(limit, window, limiterMaxKeys), tooManyRequestsMsg)
	}
	answers := perUser(answerWritesPerMin, time.Minute)
	servers := router.Group("/servers/:id/boas-vindas", authMiddleware)
	servers.GET("", h.GetView)
	servers.POST("/regras", answers, h.AcceptRules)
	servers.PUT("/respostas", answers, h.PutAnswers)
	servers.GET("/config", h.GetConfig)
	servers.PUT("/config", perUser(configWritesPerHour, time.Hour), h.PutConfig)
}
