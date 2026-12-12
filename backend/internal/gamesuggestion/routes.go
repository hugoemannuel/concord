package gamesuggestion

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

const (
	// suggestionsPerWindow sugestões por pessoa a cada suggestionWindow: dá para
	// mandar várias de uma vez, mas não para encher a lista do time.
	suggestionsPerWindow = 5
	suggestionWindow     = 10 * time.Minute
	limiterMaxKeys       = 10000
)

// Routes: sugerir é de quem está logado (com limite por pessoa); a lista, do
// time tech (o serviço confere e devolve vazia para os outros).
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	limit := ratelimit.ByUser(ratelimit.New(suggestionsPerWindow, suggestionWindow, limiterMaxKeys), "muitas sugestões, espere um pouco")
	g := router.Group("/sugestoes-de-jogos", authMiddleware)
	g.GET("", h.View)
	g.POST("", limit, h.Suggest)
}
