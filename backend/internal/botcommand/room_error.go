package botcommand

import (
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

// roomErrors: por que a pessoa não usa bots nesta sala. O app mostra o texto.
var roomErrors = []struct {
	err    error
	status int
	code   string
	text   string
}{
	{message.ErrRoomNotFound, http.StatusNotFound, "channel_not_found", "Esta conversa não existe ou você não tem acesso a ela."},
	{message.ErrAgeRestricted, http.StatusForbidden, "age_restricted", ""},
	{permission.ErrRulesPending, http.StatusForbidden, "rules_pending", ""},
	{message.ErrNoRoomAccess, http.StatusForbidden, "missing_permission", "Você não pode escrever nesta conversa."},
	{message.ErrBlocked, http.StatusForbidden, "blocked", "Você não pode falar com este bot."},
	{message.ErrCannotMessage, http.StatusForbidden, "cannot_message", "Você não divide mais nenhum servidor com este bot."},
	{message.ErrBotConversation, http.StatusForbidden, "bot_conversation", "Esta conversa é só de leitura."},
}

// RespondRoomError responde a recusa de quem não pode usar bots na sala (texto
// vazio na tabela = o do próprio erro).
func RespondRoomError(c *gin.Context, err error) {
	for _, e := range roomErrors {
		if errors.Is(err, e.err) {
			text := e.text
			if text == "" {
				text = e.err.Error()
			}
			c.JSON(e.status, gin.H{"error": text, "code": e.code})
			return
		}
	}
	log.Printf("[botcommand] %v", err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "Algo deu errado. Tente de novo.", "code": "internal"})
}
