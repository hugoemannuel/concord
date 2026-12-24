package botrules

import "gin-quickstart/backend/internal/message"

// occurrence é o que aconteceu: onde e quem disparou uma regra.
type occurrence struct {
	botID string
	// serverID vazio: numa conversa no privado.
	serverID, channelID, conversationID string
	// messageID: a mensagem escrita ou reagida.
	messageID string
	// userID vazio: foi o horário.
	userID string
	user   person
	// text: o que a pessoa escreveu ({mensagem}).
	text string
	// options: as opções do comando, prontas para o texto.
	options map[string]string
}

// person é quem disparou, como o bot a chama.
type person struct {
	username, name string
	isBot          bool
}

func (o *occurrence) room() message.Room {
	return message.Room{ChannelID: o.channelID, ConversationID: o.conversationID}
}

// place: onde contam a espera e o limite de ações: o servidor ou a conversa.
func (o *occurrence) place() string {
	if o.serverID != "" {
		return o.botID + "|" + o.serverID
	}
	return o.botID + "|" + o.conversationID
}
