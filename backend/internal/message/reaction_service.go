package message

import (
	"context"

	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/expression"
)

// Pôr e tirar reações, no canal e na DM. O caminho das duas salas é um só
// (reactor); aqui fica o que é de cada uma.

func (s *Service) AddChannelReaction(ctx context.Context, channelID string, messageID string, userID string, in ReactionInput) error {
	if err := ValidateEmoji(in.Emoji); err != nil {
		return err
	}
	return s.reactor().add(ctx, s.channelReaction(channelID, messageID, userID), in)
}

func (s *Service) RemoveChannelReaction(ctx context.Context, channelID string, messageID string, userID string, emoji string) error {
	if err := ValidateEmoji(emoji); err != nil {
		return err
	}
	return s.reactor().remove(ctx, s.channelReaction(channelID, messageID, userID), emoji)
}

func (s *Service) channelReaction(channelID string, messageID string, userID string) reactionTarget {
	return reactionTarget{
		channelID: channelID, messageID: messageID, userID: userID,
		destination: func(ctx context.Context) expression.Destination { return s.channelDestination(ctx, channelID) },
	}
}

// botConversation: a conversa é com um bot e quem age não é ele (só leitura).
func (s *Service) botConversation(ctx context.Context, conversationID string, userID string) bool {
	if s.convResolver == nil {
		return false
	}
	ids, err := s.convResolver.ConversationParticipantIDs(ctx, conversationID)
	if err != nil {
		return false
	}
	for _, id := range ids {
		if id != userID && bot.IsBot(id) {
			return true
		}
	}
	return false
}

func (s *Service) AddConversationReaction(ctx context.Context, conversationID string, messageID string, userID string, in ReactionInput) error {
	if err := ValidateEmoji(in.Emoji); err != nil {
		return err
	}
	if s.botConversation(ctx, conversationID, userID) {
		return ErrBotConversation
	}
	return s.reactor().add(ctx, conversationReaction(conversationID, messageID, userID), in)
}

func (s *Service) RemoveConversationReaction(ctx context.Context, conversationID string, messageID string, userID string, emoji string) error {
	if err := ValidateEmoji(emoji); err != nil {
		return err
	}
	return s.reactor().remove(ctx, conversationReaction(conversationID, messageID, userID), emoji)
}

func conversationReaction(conversationID string, messageID string, userID string) reactionTarget {
	return reactionTarget{
		conversationID: conversationID, messageID: messageID, userID: userID,
		destination: func(context.Context) expression.Destination { return expression.Destination{} },
	}
}
