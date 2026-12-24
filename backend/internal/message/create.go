package message

import (
	"context"
	"strings"
)

// Criar uma mensagem já validada (new_message.go): gravar e reler para publicar.

func (s *Service) create(ctx context.Context, n NewMessage, mention massMention) (*Message, error) {
	replyToID, err := s.replyTarget(ctx, n.ReplyToID, n.Room.ChannelID, n.Room.ConversationID)
	if err != nil {
		return nil, err
	}
	content, rich := s.rich.localize(ctx, s.imageOwner(ctx, n.Room, n.AuthorID), n.RichContent).rich().withFallback(n.Content)
	msg := &Message{
		ID:              newMessageID(ctx),
		AuthorID:        n.AuthorID,
		ChannelID:       nilIfEmpty(n.Room.ChannelID),
		ConversationID:  nilIfEmpty(n.Room.ConversationID),
		ReplyToID:       replyToID,
		Content:         content,
		MentionEveryone: mention.Everyone,
		MentionRoles:    mention.Roles,
		StickerID:       n.StickerID,
		GifURL:          n.GifURL,
		GifMetadata:     n.GifMetadata,
		Rich:            rich,
	}
	if len(n.AttachmentIDs) == 0 {
		err = s.repository.Create(ctx, msg)
	} else {
		err = s.repository.CreateWithAttachments(ctx, msg, n.AttachmentIDs)
	}
	if err != nil {
		return nil, err
	}
	return s.reloadNew(ctx, msg.ID, len(n.AttachmentIDs) > 0)
}

// replyTarget confere que a mensagem respondida é da mesma sala e devolve o
// id sem espaços (nil = não é resposta).
func (s *Service) replyTarget(ctx context.Context, replyToID *string, channelID, conversationID string) (*string, error) {
	if replyToID == nil {
		return nil, nil
	}
	trimmed := strings.TrimSpace(*replyToID)
	if trimmed == "" {
		return nil, nil
	}
	target, err := s.repository.FindByID(ctx, trimmed)
	if err != nil || !SameRoomTarget(target, channelID, conversationID) {
		return nil, ErrInvalidReply
	}
	return &trimmed, nil
}

// reloadNew relê a mensagem recém-gravada para publicar. Ela ainda não tem
// reações, e só tem anexos se foram enviados: sem eles, nada a buscar.
func (s *Service) reloadNew(ctx context.Context, id string, withAttachments bool) (*Message, error) {
	full, err := s.repository.FindNewByID(ctx, id)
	if err != nil {
		return nil, err
	}
	page := []Message{*full}
	if withAttachments {
		// O message:create publicado já leva os anexos.
		if err := s.repository.AttachAttachments(ctx, page); err != nil {
			return nil, err
		}
	}
	return &page[0], nil
}

func nilIfEmpty(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

// SetSlowmode liga o modo lento dos canais (no boot; o mesmo do /tts).
func (s *Service) SetSlowmode(gate *Slowmode) { s.slowmode = gate }
