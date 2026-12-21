package message

import (
	"context"

	"gin-quickstart/backend/internal/expression"
)

// reactionStore: o que reagir usa do banco.
type reactionStore interface {
	FindByID(ctx context.Context, id string) (*Message, error)
	AddReaction(ctx context.Context, messageID string, userID string, in ReactionInput) (bool, error)
	RemoveReaction(ctx context.Context, messageID string, userID string, emoji string) (bool, error)
}

type reactionPublisher interface {
	PublishReactionAdd(event ReactionEvent)
	PublishReactionRemove(event ReactionEvent)
}

// reactionTarget: quem reage e a mensagem, na sala dela (canal ou conversa).
type reactionTarget struct {
	channelID      string
	conversationID string
	messageID      string
	userID         string
	// destination: para onde vai o emoji (decide se um de fora pode).
	destination func(ctx context.Context) expression.Destination
}

// reactor grava a reação e avisa a sala; canal e DM passam pelo mesmo caminho.
type reactor struct {
	store       reactionStore
	publisher   reactionPublisher
	expressions *expressionUse
}

func (s *Service) reactor() reactor {
	return reactor{store: s.repository, publisher: s.publisher, expressions: s.expressions}
}

// message: a mensagem, se é mesmo desta sala.
func (r reactor) message(ctx context.Context, t reactionTarget) (*Message, error) {
	msg, err := r.store.FindByID(ctx, t.messageID)
	if err != nil || !SameRoomTarget(msg, t.channelID, t.conversationID) {
		return nil, ErrMessageNotFound
	}
	return msg, nil
}

func reactionEvent(msg *Message, userID string, emoji string) ReactionEvent {
	return ReactionEvent{
		ChannelID:      msg.ChannelID,
		ConversationID: msg.ConversationID,
		MessageID:      msg.ID,
		UserID:         userID,
		Emoji:          emoji,
	}
}

func (r reactor) add(ctx context.Context, t reactionTarget, in ReactionInput) error {
	msg, err := r.message(ctx, t)
	if err != nil {
		return err
	}
	if err := r.expressions.reaction(ctx, t.destination(ctx), t.messageID, t.userID, in.Emoji); err != nil {
		return err
	}
	changed, err := r.store.AddReaction(ctx, t.messageID, t.userID, in)
	if err != nil {
		return err
	}
	if changed {
		event := reactionEvent(msg, t.userID, in.Emoji)
		event.Super = in.isSuper()
		r.publisher.PublishReactionAdd(event)
	}
	return nil
}

func (r reactor) remove(ctx context.Context, t reactionTarget, emoji string) error {
	msg, err := r.message(ctx, t)
	if err != nil {
		return err
	}
	removed, err := r.store.RemoveReaction(ctx, t.messageID, t.userID, emoji)
	if err != nil {
		return err
	}
	if removed {
		r.publisher.PublishReactionRemove(reactionEvent(msg, t.userID, emoji))
	}
	return nil
}
