package apiaccess

import (
	"context"
	"net/http"
	"strings"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// BotReader diz se o bot lê as mensagens de um servidor (botapp.Access).
type BotReader interface {
	ReadsServer(ctx context.Context, botID, serverID string) (bool, error)
	ReadsChannel(ctx context.Context, botID, channelID string) (bool, error)
}

// reads: o bot lê as mensagens do servidor desta rota. Rota sem servidor (uma
// DM) ou canal que não existe: não. A pessoa lê se deu o escopo de ler.
func (g *Gate) reads(c *gin.Context, cred apicredential.Credential, path string) bool {
	if cred.Kind != authctx.Bot {
		return cred.Context().Has(apicredential.ScopeMessagesRead)
	}
	ctx := c.Request.Context()
	var reads bool
	var err error
	switch {
	case strings.HasPrefix(path, "/api/servers/:id/"):
		reads, err = g.reader.ReadsServer(ctx, cred.UserID, c.Param("id"))
	case strings.HasPrefix(path, "/api/topics/:id"):
		reads, err = g.reader.ReadsChannel(ctx, cred.UserID, c.Param("id"))
	case c.Param("channelId") != "":
		reads, err = g.reader.ReadsChannel(ctx, cred.UserID, c.Param("channelId"))
	}
	return err == nil && reads
}

// allowReading recusa o bot sem leitura nas rotas que mostram mensagens de canal.
func allowReading(c *gin.Context, route Route, reads bool) bool {
	if !route.Reads || reads {
		return true
	}
	c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "este bot não lê as mensagens deste servidor", "code": "reads_messages_off"})
	return false
}
