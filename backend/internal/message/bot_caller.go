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

// listForCaller tira da lista o que nunca vai a um bot: a mídia de visualização
// única e, num canal, a mensagem temporária (guardada fora do prazo, ela não
// seria temporária). Mesma regra dos eventos (botevent). Os outros veem tudo.
func listForCaller[T any](c *gin.Context, items []T, message func(T) Message) []T {
	if !authctx.IsBot(c) {
		return items
	}
	seen := make([]T, 0, len(items))
	for _, item := range items {
		if m := message(item); m.ViewOnce == nil && (m.ChannelID == nil || m.ExpiresAt == nil) {
			seen = append(seen, item)
		}
	}
	return seen
}
