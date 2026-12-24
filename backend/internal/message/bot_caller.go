package message

import (
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// O que a API não mostra a quem chama com um token (mesma regra dos eventos, em
// botevent). A sessão do app vê tudo o que as permissões deixam.

// forCaller tira da resposta o texto da mensagem citada que quem chama não pode
// ler: o bot sem leitura no servidor, a pessoa que não deu o escopo de ler, e
// nenhum bot vê a passageira.
func forCaller(c *gin.Context, msg *Message) *Message {
	cred := authctx.CredentialOf(c)
	if msg.ReplyTo == nil || msg.ReplyTo.AuthorID == c.GetString(authctx.UserIDKey) || readsQuote(cred, msg) {
		return msg
	}
	seen, quote := *msg, *msg.ReplyTo
	quote.Content = ""
	seen.ReplyTo = &quote
	return &seen
}

func readsQuote(cred authctx.Credential, msg *Message) bool {
	if cred.Kind != authctx.Bot {
		return cred.ReadsMessages
	}
	// Na DM, a conversa é com ele.
	return !msg.ReplyTo.Fleeting && (msg.ChannelID == nil || cred.ReadsMessages)
}

// listForCaller esvazia, para um bot, as mensagens passageiras da lista: a mídia
// de visualização única e a temporária de canal (guardada fora do prazo, ela não
// seria temporária). Ficam o id, o autor e a hora, para a paginação não furar.
func listForCaller[T any](c *gin.Context, items []T, message func(*T) *Message) []T {
	if !authctx.IsBot(c) {
		return items
	}
	for i := range items {
		m := message(&items[i])
		if m.fleeting() && m.AuthorID != c.GetString(authctx.UserIDKey) {
			*m = Message{ID: m.ID, AuthorID: m.AuthorID, Author: m.Author, ChannelID: m.ChannelID, ConversationID: m.ConversationID, CreatedAt: m.CreatedAt, ExpiresAt: m.ExpiresAt}
			continue
		}
		*m = *forCaller(c, m)
	}
	return items
}

func pinnedMessage(p *PinnedMessage) *Message { return &p.Message }

// fleeting: visualização única ou temporária num canal.
func (m *Message) fleeting() bool {
	return m.ViewOnce != nil || (m.ChannelID != nil && m.ExpiresAt != nil)
}
