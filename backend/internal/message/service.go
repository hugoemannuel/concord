package message

import (
	"context"
	"errors"
	"gin-quickstart/backend/internal/permission"
	"strings"
	"time"
)

var (
	ErrContentRequired     = errors.New("content is required")
	ErrMessageNotFound     = errors.New("message not found")
	ErrNotAuthor           = errors.New("only the author can delete this message")
	ErrSystemChannelDelete = errors.New("messages in system channels cannot be deleted")
	ErrMessageHidden       = errors.New("message not found")
	ErrInvalidReply        = errors.New("invalid reply target")
	ErrInvalidSticker      = errors.New("invalid sticker or sticker does not belong to this server")
	ErrInvalidGifURL       = errors.New("invalid gif url")
)

type EventPublisher interface {
	PublishMessageCreate(event CreateEvent)
	PublishMessageDelete(event DeleteEvent)
	PublishMessageUpdate(event UpdateEvent)
	PublishPollUpdate(event PollUpdateEvent)
	PublishReactionAdd(event ReactionEvent)
	PublishReactionRemove(event ReactionEvent)
	PublishMessagePin(event PinEvent)
	PublishMessageUnpin(event UnpinEvent)
}

type ChannelResolver interface {
	ChannelServerID(ctx context.Context, channelID string) (string, error)
}

// SystemChannelChecker diz se o canal é um canal fixo de sistema ("musica" ou "avisos").
type SystemChannelChecker interface {
	IsSystemChannel(ctx context.Context, channelID string) (bool, error)
}

type ConversationResolver interface {
	ConversationParticipantIDs(ctx context.Context, conversationID string) ([]string, error)
	// RevealConversation reabre a DM para quem tinha fechado.
	RevealConversation(ctx context.Context, conversationID string) error
}

// FileRemover apaga o arquivo de um anexo do disco (media.Store).
type FileRemover interface {
	Remove(name string) error
}

type Service struct {
	repository      *Repository
	listStore       messageListStore
	edits           editStore
	publisher       EventPublisher
	channelResolver ChannelResolver
	convResolver    ConversationResolver
	files           FileRemover
	perms           PermissionChecker
	// roles lê os cargos do servidor para a menção de cargo (mention_role.go).
	roles          RoleSource
	mentionLimiter *mentionLimiter
	slowmode       *Slowmode
	expressions    *expressionUse
	audit          AuditRecorder
	// pollImages copia as imagens das respostas de enquete (poll_image.go).
	pollImages *PollImages
	// rich: imagens e autoria das mensagens de bot e webhook (rich_post.go).
	rich richSupport
}

func MessageService(repository *Repository, publisher EventPublisher, channelResolver ChannelResolver, convResolver ConversationResolver, files FileRemover, perms PermissionChecker) *Service {
	return &Service{
		repository:      repository,
		listStore:       repository,
		edits:           repository,
		publisher:       publisher,
		channelResolver: channelResolver,
		convResolver:    convResolver,
		files:           files,
		perms:           perms,
		mentionLimiter:  newMentionLimiter(mentionEveryoneCooldown, time.Now),
	}
}

func SameRoomTarget(target *Message, channelID string, conversationID string) bool {
	if target == nil {
		return false
	}
	if channelID != "" {
		return target.ChannelID != nil && *target.ChannelID == channelID && target.ConversationID == nil
	}
	if conversationID != "" {
		return target.ConversationID != nil && *target.ConversationID == conversationID && target.ChannelID == nil
	}
	return false
}

func normalizeMediaPointers(stickerID *string, gifURL *string) (*string, *string, error) {
	if stickerID != nil {
		trimmed := strings.TrimSpace(*stickerID)
		if trimmed == "" {
			stickerID = nil
		} else {
			stickerID = &trimmed
		}
	}
	if gifURL != nil {
		trimmed := strings.TrimSpace(*gifURL)
		if trimmed == "" {
			gifURL = nil
		} else if len(trimmed) > 1024 || (!strings.HasPrefix(trimmed, "https://") && !strings.HasPrefix(trimmed, "http://")) {
			return nil, nil, ErrInvalidGifURL
		} else {
			gifURL = &trimmed
		}
	}
	return stickerID, gifURL, nil
}

func (s *Service) ListChannelMessages(ctx context.Context, channelID string, viewerID string, limit int, before string) ([]Message, error) {
	messages, err := s.repository.ListByChannel(ctx, channelID, limit, before)
	if err != nil {
		return nil, err
	}
	if err := s.repository.AttachPolls(ctx, messages, viewerID); err != nil {
		return nil, err
	}
	if err := s.repository.AttachAttachments(ctx, messages); err != nil {
		return nil, err
	}
	return messages, nil
}

func (s *Service) ListConversationMessages(ctx context.Context, conversationID string, viewerID string, limit int, before string) ([]Message, error) {
	messages, err := s.repository.ListByConversation(ctx, conversationID, limit, before)
	if err != nil {
		return nil, err
	}
	if err := s.repository.AttachPolls(ctx, messages, viewerID); err != nil {
		return nil, err
	}
	if err := s.repository.AttachAttachments(ctx, messages); err != nil {
		return nil, err
	}
	return messages, nil
}

// canModerate: no canal, apaga (ou encerra enquete) quem vê o canal e é o
// autor, ou tem MANAGE_MESSAGES.
func (s *Service) canModerate(ctx context.Context, channelID string, authorID string, userID string) error {
	if s.perms == nil {
		if authorID != userID {
			return ErrNotAuthor
		}
		return nil
	}
	perms, err := s.perms.ChannelPerms(ctx, channelID, userID)
	if err != nil || perms&permission.ViewChannel == 0 {
		return ErrMessageNotFound
	}
	if authorID != userID && !permission.Has(perms, permission.ManageMessages) {
		return ErrNotAuthor
	}
	return nil
}

func (s *Service) isSystemChannel(ctx context.Context, channelID string) bool {
	if checker, ok := s.channelResolver.(SystemChannelChecker); ok {
		isSys, err := checker.IsSystemChannel(ctx, channelID)
		return err == nil && isSys
	}
	return false
}

// CreateSystemChannelMessage grava uma mensagem do próprio servidor (ex.: o
// aviso de aniversário) no canal e avisa quem está nele. authorID é quem
// responde pelo servidor (o dono); o app mostra a mensagem como do servidor.
func (s *Service) CreateSystemChannelMessage(ctx context.Context, channelID string, authorID string, content string, kind string) (*Message, error) {
	return s.PostSystemNotice(ctx, SystemNotice{ChannelID: channelID, AuthorID: authorID, Content: content, Kind: kind})
}

// canManageChannelMessages verifica se o usuário pode gerenciar mensagens no canal (permissão MANAGE_MESSAGES ou dono).
func (s *Service) canManageChannelMessages(ctx context.Context, channelID string, userID string) error {
	if s.perms == nil {
		return nil
	}
	perms, err := s.perms.ChannelPerms(ctx, channelID, userID)
	if err != nil || perms&permission.ViewChannel == 0 {
		return ErrMessageNotFound
	}
	if !permission.Has(perms, permission.ManageMessages) {
		return permission.ErrMissingPermission
	}
	return nil
}
