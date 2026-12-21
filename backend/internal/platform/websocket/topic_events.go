package websocket

import (
	"slices"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/platform/wsevent"
)

// Eventos de tópico e de fórum (ADR 0115). Os nomes são novos de propósito: os
// apps de antes dos tópicos ignoram evento que não conhecem.

// topicOutside: o que quem não está com o tópico aberto recebe, e quem recebe.
// nil = canal comum (na sala do servidor recebe todo mundo que o vê).
type topicOutside struct {
	event   []byte
	members []string
}

func (o *topicOutside) data() []byte {
	if o == nil {
		return nil
	}
	return o.event
}

func (o *topicOutside) reaches(userID string) bool {
	return o == nil || slices.Contains(o.members, userID)
}

// publishTopicMessage: quem está com o tópico aberto recebe o message:create de
// sempre; quem participa e não está recebe topic:message.
func (h *Hub) publishTopicMessage(event message.CreateEvent) {
	h.publishToChannel(event.ServerID, event.Topic.ID, wsevent.Marshal("message:create", event), &topicOutside{
		members: slices.Concat(event.Topic.MemberIDs, event.Topic.MentionedIDs),
		event: wsevent.Marshal("topic:message", map[string]any{
			"channel_id": event.ChannelID, "server_id": event.ServerID,
			"message": event.Message, "topic": event.Topic.View,
			"age_restricted": event.AgeRestricted,
		}),
	})
}

// PublishToChannelViewers manda um evento de tópico ou fórum a quem está com o
// servidor aberto e vê o canal.
func (h *Hub) PublishToChannelViewers(serverID, channelID, eventType string, payload any) {
	h.BroadcastToServerChannel(serverID, channelID, wsevent.Marshal(eventType, payload))
}

// PublishToOpenChannel manda só a quem está com a sala do canal aberta.
func (h *Hub) PublishToOpenChannel(channelID, eventType string, payload any) {
	h.BroadcastToRoom("channel:"+channelID, wsevent.Marshal(eventType, payload))
}

// PublishToUser manda às janelas da própria pessoa.
func (h *Hub) PublishToUser(userID, eventType string, payload any) {
	h.SendToUser(userID, wsevent.Marshal(eventType, payload))
}
