package botrules

import (
	"gin-quickstart/backend/internal/botevent"
	"gin-quickstart/backend/internal/message"
)

// Wants: alguma regra deste bot depende do que acontece no app.
func (e *Engine) Wants(botID string) bool {
	rules := e.index.of(botID)
	return rules != nil && rules.hears()
}

// Deliver acha as regras que o evento dispara e as põe na fila. O que é barato de
// decidir (o texto, o emoji) é decidido aqui; o resto, em admit.
func (e *Engine) Deliver(botID string, ev botevent.Event) {
	rules := e.index.of(botID)
	if rules == nil {
		return
	}
	occ := &occurrence{botID: botID, serverID: ev.ServerID, channelID: ev.ChannelID, conversationID: ev.ConversationID}
	for _, rule := range rules.triggered(ev, occ) {
		e.enqueue(rule, occ)
	}
}

// triggered devolve as regras do evento e completa occ.
func (b *botRules) triggered(ev botevent.Event, occ *occurrence) []*liveRule {
	switch data := ev.Payload.(type) {
	case botevent.MessageData:
		if ev.Type != botevent.MessageCreate || !fromSomeone(data.Message) {
			return nil
		}
		occ.userID, occ.messageID, occ.text = data.Message.AuthorID, data.Message.ID, data.Message.Content
		return b.heard(data.Message.Content, ev.Addressed)
	case botevent.ReactionData:
		if ev.Type != botevent.ReactionAdd {
			return nil
		}
		occ.userID, occ.messageID = data.UserID, data.MessageID
		return b.reacted(data)
	case botevent.MemberData:
		if ev.Type != botevent.MemberJoin {
			return nil
		}
		occ.userID = data.Member.UserID
		return b.byTrigger[OnMemberJoin]
	case botevent.MemberLeaveData:
		occ.userID = data.UserID
		return b.byTrigger[OnMemberLeave]
	}
	return nil
}

// fromSomeone: uma pessoa escreveu isto. Bot, webhook e aviso do servidor não
// disparam regra (bot respondendo a bot não acaba).
func fromSomeone(m message.Message) bool {
	return m.SystemKind == nil && m.WebhookID == nil && (m.Author == nil || !m.Author.IsBot)
}

func (b *botRules) heard(content string, addressed bool) []*liveRule {
	var out []*liveRule
	text := fold(content)
	for _, rule := range b.byTrigger[OnMessage] {
		if matches(rule.Trigger.Match, rule.want, text) {
			out = append(out, rule)
		}
	}
	if addressed {
		out = append(out, b.byTrigger[OnMention]...)
	}
	return out
}

func (b *botRules) reacted(data botevent.ReactionData) []*liveRule {
	var out []*liveRule
	for _, rule := range b.byTrigger[OnReaction] {
		if sameEmoji(rule.Trigger.Emoji, data.Emoji) && (rule.Trigger.MessageID == "" || rule.Trigger.MessageID == data.MessageID) {
			out = append(out, rule)
		}
	}
	return out
}
