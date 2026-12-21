package message

import (
	"context"
	"slices"
	"strconv"

	"github.com/gin-gonic/gin"
)

const (
	defaultListLimit = 50
	maxListLimit     = 100
)

// ListParams descreve a janela pedida em GET /messages: últimas mensagens,
// página anterior (before), página posterior (after) ou janela em volta de uma
// mensagem específica (around).
type ListParams struct {
	Limit  int
	Before string
	After  string
	Around string
}

type roomScope struct {
	column string
	roomID string
}

func channelScope(channelID string) roomScope {
	return roomScope{column: "channel_id", roomID: channelID}
}

func conversationScope(conversationID string) roomScope {
	return roomScope{column: "conversation_id", roomID: conversationID}
}

type messageListStore interface {
	ListRoom(ctx context.Context, scope roomScope, params ListParams) ([]Message, error)
	AttachPolls(ctx context.Context, messages []Message, viewerID string) error
	AttachAttachments(ctx context.Context, messages []Message) error
	AttachTopics(ctx context.Context, messages []Message) error
}

func parseListLimit(raw string) int {
	parsed, err := strconv.Atoi(raw)
	if err != nil || parsed <= 0 || parsed > maxListLimit {
		return defaultListLimit
	}
	return parsed
}

func parseListParams(c *gin.Context) ListParams {
	return ListParams{
		Limit:  parseListLimit(c.Query("limit")),
		Before: c.Query("before"),
		After:  c.Query("after"),
		Around: c.Query("around"),
	}
}

// aroundWindowLimits divide o limite entre mensagens anteriores e posteriores
// ao alvo (ex.: 50 -> 25 anteriores + 1 alvo + 24 posteriores).
func aroundWindowLimits(limit int) (beforeLimit, afterLimit int) {
	if limit <= 1 {
		return 0, 0
	}
	beforeLimit = limit / 2
	afterLimit = limit - beforeLimit - 1
	return beforeLimit, afterLimit
}

func reverseMessages(msgs []Message) {
	slices.Reverse(msgs)
}

// combineAroundMessages junta mais novas (ASC), alvo e mais antigas (DESC) na
// convenção do endpoint: da mais nova para a mais antiga (created_at DESC, id DESC).
func combineAroundMessages(older []Message, target Message, newer []Message) []Message {
	reverseMessages(newer)
	out := make([]Message, 0, len(newer)+1+len(older))
	out = append(out, newer...)
	out = append(out, target)
	out = append(out, older...)
	return out
}

func (s *Service) messageListStore() messageListStore {
	if s.listStore == nil {
		return s.repository
	}
	return s.listStore
}

func (s *Service) listRoomMessages(ctx context.Context, scope roomScope, viewerID string, params ListParams) ([]Message, error) {
	store := s.messageListStore()
	messages, err := store.ListRoom(ctx, scope, params)
	if err != nil {
		return nil, err
	}
	if err := store.AttachPolls(ctx, messages, viewerID); err != nil {
		return nil, err
	}
	if err := store.AttachAttachments(ctx, messages); err != nil {
		return nil, err
	}
	return messages, nil
}

// ListChannelMessagesWindow: a página do canal, com o cartão do tópico que cada
// mensagem abriu.
func (s *Service) ListChannelMessagesWindow(ctx context.Context, channelID string, viewerID string, params ListParams) ([]Message, error) {
	messages, err := s.listRoomMessages(ctx, channelScope(channelID), viewerID, params)
	if err != nil {
		return nil, err
	}
	return messages, s.messageListStore().AttachTopics(ctx, messages)
}

func (s *Service) ListConversationMessagesWindow(ctx context.Context, conversationID string, viewerID string, params ListParams) ([]Message, error) {
	return s.listRoomMessages(ctx, conversationScope(conversationID), viewerID, params)
}
