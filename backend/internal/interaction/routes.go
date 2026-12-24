package interaction

import (
	"time"

	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Quanto cada pessoa usa comandos e botões (um jogo com botões passa com folga).
const (
	opensPerWindow = 15
	opensWindow    = 10 * time.Second
	opensPerMinute = 60
	limiterKeys    = 20_000
	tooFast        = "Rápido demais. Espere um pouco e tente de novo."
)

func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	burst := ratelimit.ByUser(ratelimit.New(opensPerWindow, opensWindow, limiterKeys), tooFast)
	steady := ratelimit.ByUser(ratelimit.New(opensPerMinute, time.Minute, limiterKeys), tooFast)
	router.POST("/channels/:channelId/interactions", authMiddleware, burst, steady, h.Open(botcommand.ChannelRoom))
	router.POST("/conversations/:id/interactions", authMiddleware, burst, steady, h.Open(botcommand.ConversationRoom))

	// Do bot: sem login, com o token da própria interação no caminho (o httplog não
	// o grava).
	bot := router.Group("/interactions/:id/:token", hideToken)
	bot.POST("/callback", h.Callback)
	bot.POST("/messages", h.FollowUp)
	bot.PATCH("/messages/@original", h.EditOriginal)
	bot.DELETE("/messages/@original", h.DeleteOriginal)
}
