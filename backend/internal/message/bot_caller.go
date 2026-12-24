package message

import (
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// forCaller tira da resposta o que quem chama não pode ler: o bot sem leitura
// no servidor não vê, pela prévia da resposta, o texto da mensagem que respondeu.
func forCaller(c *gin.Context, msg *Message) *Message {
	if msg.ChannelID == nil || msg.ReplyTo == nil || msg.ReplyTo.AuthorID == c.GetString(authctx.UserIDKey) {
		return msg
	}
	if authctx.CredentialOf(c).ReadsMessages {
		return msg
	}
	seen := *msg
	preview := *msg.ReplyTo
	preview.Content = ""
	seen.ReplyTo = &preview
	return &seen
}
