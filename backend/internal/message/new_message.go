package message

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/expression"
)

// NewMessage é uma mensagem pronta para sair, num canal ou numa conversa.
type NewMessage struct {
	Room          Room
	AuthorID      string
	Content       string
	ReplyToID     *string
	AttachmentIDs []string
	StickerID     *string
	GifURL        *string
	GifMetadata   *GifMetadata
	// MentionRoleIDs: os cargos que o app marcou na lista do "@" (ADR 0065). O
	// que não puder pingar é ignorado; a mensagem sai do mesmo jeito.
	MentionRoleIDs []string
	// RichContent: embeds, botões e o resto do que só bot e webhook mandam.
	RichContent
	// NoSlowmode: não espera nem gasta a vez do modo lento (webhook e resposta a
	// comando, que têm o próprio limite).
	NoSlowmode bool
}

// normalize apara a figurinha e o GIF (só espaços conta como sem).
func (n *NewMessage) normalize() (err error) {
	n.StickerID, n.GifURL, err = normalizeMediaPointers(n.StickerID, n.GifURL)
	return err
}

func (n NewMessage) validate() error {
	return validateNewMessageWithMedia(n.Content, n.AttachmentIDs, n.StickerID != nil || n.GifURL != nil || len(n.Embeds) > 0)
}

// Post valida, grava e publica a mensagem na sala dela. Quem chama já conferiu
// se o autor pode escrever ali.
func (s *Service) Post(ctx context.Context, n NewMessage) (*Message, error) {
	if err := n.normalize(); err != nil {
		return nil, err
	}
	if err := explain(n.validate(), n.Content, n.Mentions != nil); err != nil {
		return nil, err
	}
	if n.Room.ChannelID == "" {
		return s.postToConversation(ctx, n)
	}
	if n.NoSlowmode {
		return s.postToChannel(ctx, n)
	}
	return s.slowmode.Run(ctx, n.Room.ChannelID, n.AuthorID, func() (*Message, error) {
		return s.postToChannel(ctx, n)
	})
}

// postToChannel grava a mensagem já validada e publica o message:create.
func (s *Service) postToChannel(ctx context.Context, n NewMessage) (*Message, error) {
	dest := s.channelDestination(ctx, n.Room.ChannelID)
	var err error
	if n.Content, err = s.expressions.message(ctx, dest, n.AuthorID, n.Content, n.StickerID); err != nil {
		return nil, err
	}
	mention := s.resolveMassMention(ctx, dest.ServerID, n)
	msg, err := s.create(ctx, n, mention)
	if err != nil {
		// Mensagem que não saiu não gasta a vez do anti-spam.
		if mention.pings() {
			s.mentionLimiter.Release(n.AuthorID, n.Room.ChannelID)
		}
		return nil, err
	}
	s.publisher.PublishMessageCreate(CreateEvent{ChannelID: msg.ChannelID, ServerID: dest.ServerID, Message: *msg})
	return msg, nil
}

// postToConversation grava e publica a mensagem de uma DM ou grupo. Lá
// @all/@here e cargo são texto puro.
func (s *Service) postToConversation(ctx context.Context, n NewMessage) (*Message, error) {
	var err error
	if n.Content, err = s.expressions.message(ctx, expression.Destination{}, n.AuthorID, n.Content, n.StickerID); err != nil {
		return nil, err
	}
	msg, err := s.create(ctx, n, massMention{})
	if err != nil {
		return nil, err
	}
	s.publisher.PublishMessageCreate(CreateEvent{
		ConversationID: msg.ConversationID,
		UserIDs:        s.reopenConversation(ctx, n.Room.ConversationID),
		Message:        *msg,
	})
	return msg, nil
}

// reopenConversation: mensagem nova reabre a DM para quem tinha fechado (como
// no Discord). Devolve os participantes.
func (s *Service) reopenConversation(ctx context.Context, conversationID string) []string {
	if s.convResolver == nil {
		return nil
	}
	if err := s.convResolver.RevealConversation(ctx, conversationID); err != nil {
		log.Printf("[message] reveal conversation %s: %v", conversationID, err)
	}
	userIDs, _ := s.convResolver.ConversationParticipantIDs(ctx, conversationID)
	return userIDs
}
