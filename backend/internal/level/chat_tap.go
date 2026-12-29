package level

import (
	"context"
	"sync/atomic"
	"time"

	"gin-quickstart/backend/internal/message"
)

const chatXPTapTimeout = 5 * time.Second

// ChatTap observa mensagens publicadas para conceder XP de chat sem acoplar o
// serviço de mensagens ao domínio de níveis. Pode ser ligado depois (Attach),
// seguindo o mesmo padrão do push.Tap em wire_chat.go.
type ChatTap struct {
	ctx     context.Context
	handler atomic.Pointer[ChatXP]
}

func NewChatTap(ctx context.Context) *ChatTap {
	if ctx == nil {
		ctx = context.Background()
	}
	return &ChatTap{ctx: ctx}
}

func (t *ChatTap) Attach(chatXP *ChatXP) {
	t.handler.Store(chatXP)
}

// WrapMessages envolve um message.EventPublisher para observar PublishMessageCreate.
func WrapMessages(inner message.EventPublisher, tap *ChatTap) message.EventPublisher {
	if tap == nil {
		return inner
	}
	return &chatMessagePublisher{inner: inner, tap: tap}
}

type chatMessagePublisher struct {
	inner message.EventPublisher
	tap   *ChatTap
}

func (p *chatMessagePublisher) PublishMessageCreate(event message.CreateEvent) {
	p.inner.PublishMessageCreate(event)
	h := p.tap.handler.Load()
	if h == nil {
		return
	}
	msg := chatMessageFromEvent(event)
	go func() {
		ctx, cancel := context.WithTimeout(p.tap.ctx, chatXPTapTimeout)
		defer cancel()
		h.OnMessage(ctx, msg)
	}()
}

func (p *chatMessagePublisher) PublishMessageDelete(event message.DeleteEvent) {
	p.inner.PublishMessageDelete(event)
}

func (p *chatMessagePublisher) PublishMessageUpdate(event message.UpdateEvent) {
	p.inner.PublishMessageUpdate(event)
}

func (p *chatMessagePublisher) PublishPollUpdate(event message.PollUpdateEvent) {
	p.inner.PublishPollUpdate(event)
}

func (p *chatMessagePublisher) PublishReactionAdd(event message.ReactionEvent) {
	p.inner.PublishReactionAdd(event)
}

func (p *chatMessagePublisher) PublishReactionRemove(event message.ReactionEvent) {
	p.inner.PublishReactionRemove(event)
}

func (p *chatMessagePublisher) PublishMessagePin(event message.PinEvent) {
	p.inner.PublishMessagePin(event)
}

func (p *chatMessagePublisher) PublishMessageUnpin(event message.UnpinEvent) {
	p.inner.PublishMessageUnpin(event)
}

func chatMessageFromEvent(event message.CreateEvent) ChatMessage {
	m := event.Message
	var channelID, conversationID string
	if event.ChannelID != nil {
		channelID = *event.ChannelID
	}
	if event.ConversationID != nil {
		conversationID = *event.ConversationID
	}
	isBot := m.Author != nil && m.Author.IsBot
	hasMedia := len(m.Attachments) > 0 || m.StickerID != nil || m.GifURL != nil || m.ViewOnce != nil || m.Poll != nil
	return ChatMessage{
		AuthorID:       m.AuthorID,
		IsBot:          isBot,
		IsSystem:       m.SystemKind != nil,
		Content:        m.Content,
		HasMedia:       hasMedia,
		ChannelID:      channelID,
		ConversationID: conversationID,
	}
}
