package botevent

import (
	"context"
	"log"
	"slices"
	"strings"

	"gin-quickstart/backend/internal/message"
)

// Mensagens: a regra mais delicada. Num canal, o bot precisa ver o canal e, além
// disso, ler as mensagens do servidor ou ser o assunto (mencionado, respondido).
// Mídia de visualização única nunca vai a bot; mensagem temporária só vai a quem
// ela se dirige, para não ficar guardada fora do prazo. O bot não recebe o que
// ele mesmo mandou (já veio na resposta da API).

type messageEvent struct {
	serverID, parentID        string
	channelID, conversationID *string
	userIDs                   []string
	msg                       message.Message
}

func value(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func (r *router) message(ctx context.Context, typ string, ev messageEvent) {
	if ev.msg.ViewOnce != nil {
		return
	}
	if ev.conversationID != nil {
		r.directMessage(typ, ev)
		return
	}
	if ev.channelID != nil && ev.serverID != "" {
		r.channelMessage(ctx, typ, ev)
	}
}

func (ev messageEvent) data(typ string, msg message.Message) Event {
	event := NewEvent(typ, MessageData{
		ServerID: ev.serverID, ChannelID: value(ev.channelID), ConversationID: value(ev.conversationID), ParentID: ev.parentID, Message: msg,
	})
	event.ServerID, event.ChannelID, event.ConversationID = ev.serverID, value(ev.channelID), value(ev.conversationID)
	return event
}

// directMessage: na DM, todo bot participante recebe.
func (r *router) directMessage(typ string, ev messageEvent) {
	event := ev.data(typ, ev.msg)
	event.Addressed = true
	for _, id := range ev.userIDs {
		if id != ev.msg.AuthorID && r.bus.wants(id) {
			r.bus.SendTo(id, event)
		}
	}
}

func (r *router) channelMessage(ctx context.Context, typ string, ev messageEvent) {
	bots := slices.DeleteFunc(r.bots(ev.serverID), func(id string) bool { return id == ev.msg.AuthorID })
	if len(bots) == 0 {
		return
	}
	addressed := r.addressed(ctx, ev)
	full, blind := ev.data(typ, ev.msg), ev.data(typ, withoutQuote(ev.msg))
	for _, botID := range bots {
		if !r.canView(ctx, *ev.channelID, botID) {
			continue
		}
		reads, isAddressed := r.reads(ctx, ev.serverID, botID), addressed(botID)
		if !isAddressed && (!reads || ev.msg.ExpiresAt != nil) {
			continue
		}
		event := full
		if !reads && !repliesTo(ev.msg, botID) {
			event = blind
		}
		event.Addressed = isAddressed
		r.bus.SendTo(botID, event)
	}
}

func repliesTo(msg message.Message, userID string) bool {
	return msg.ReplyTo != nil && msg.ReplyTo.AuthorID == userID
}

// withoutQuote tira o texto da mensagem respondida: quem a escreveu não falou com o bot.
func withoutQuote(msg message.Message) message.Message {
	if msg.ReplyTo == nil {
		return msg
	}
	quote := *msg.ReplyTo
	quote.Content = ""
	msg.ReplyTo = &quote
	return msg
}

// addressed diz se a mensagem fala com o bot: resposta a ele, menção pelo @ ou
// pelo cargo próprio dele. @all e @here não contam.
func (r *router) addressed(ctx context.Context, ev messageEvent) func(botID string) bool {
	mentioned := r.mentioned(ctx, ev)
	return func(botID string) bool { return repliesTo(ev.msg, botID) || slices.Contains(mentioned, botID) }
}

func (r *router) mentioned(ctx context.Context, ev messageEvent) []string {
	if !strings.Contains(ev.msg.Content, "@") {
		return nil
	}
	ids, err := r.Mentions.MentionedUserIDs(ctx, ev.serverID, ev.msg)
	if err != nil {
		log.Printf("[botevent] menções de %s: %v", ev.msg.ID, err)
	}
	if len(ev.msg.MentionRoles) == 0 {
		return ids
	}
	snap, err := r.Perms.Snapshot(ctx, ev.serverID)
	if err != nil {
		return ids
	}
	for _, mention := range ev.msg.MentionRoles {
		if role, ok := snap.Roles[mention.ID]; ok && role.BotID != nil {
			ids = append(ids, *role.BotID)
		}
	}
	return ids
}

// messageDeleted: só o id, a quem lê o canal ou está na DM.
func (r *router) messageDeleted(ctx context.Context, ev message.DeleteEvent) {
	event := NewEvent(MessageDelete, MessageDeleteData{
		ServerID: ev.ServerID, ChannelID: value(ev.ChannelID), ConversationID: value(ev.ConversationID), MessageID: ev.MessageID,
	})
	event.ServerID, event.ChannelID, event.ConversationID = ev.ServerID, value(ev.ChannelID), value(ev.ConversationID)
	if ev.ChannelID == nil {
		r.toParticipants(event, ev.UserIDs, "")
		return
	}
	for _, botID := range r.bots(ev.ServerID) {
		if r.canView(ctx, *ev.ChannelID, botID) && r.reads(ctx, ev.ServerID, botID) {
			r.bus.SendTo(botID, event)
		}
	}
}

// reaction: a quem vê o canal. A reação não traz o texto da mensagem, então não
// pede leitura (é como um bot de cargos por reação funciona).
func (r *router) reaction(ctx context.Context, typ string, ev message.ReactionEvent) {
	data := ReactionData{ChannelID: value(ev.ChannelID), ConversationID: value(ev.ConversationID), MessageID: ev.MessageID, UserID: ev.UserID, Emoji: ev.Emoji}
	if ev.ChannelID == nil {
		r.directReaction(ctx, typ, data)
		return
	}
	serverID, err := r.Perms.ChannelServerID(ctx, data.ChannelID)
	if err != nil {
		return
	}
	data.ServerID = serverID
	r.toServer(serverID, typ, data.ChannelID, data, func(botID string) bool {
		return botID != ev.UserID && r.canView(ctx, data.ChannelID, botID)
	})
}

func (r *router) directReaction(ctx context.Context, typ string, data ReactionData) {
	ids, err := r.Conversations.ConversationParticipantIDs(ctx, data.ConversationID)
	if err != nil {
		return
	}
	event := NewEvent(typ, data)
	event.ConversationID = data.ConversationID
	r.toParticipants(event, ids, data.UserID)
}

// toParticipants manda aos bots de uma DM, menos a skip.
func (r *router) toParticipants(event Event, userIDs []string, skip string) {
	for _, id := range userIDs {
		if id != skip && r.bus.wants(id) {
			r.bus.SendTo(id, event)
		}
	}
}
