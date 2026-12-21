package message

import (
	"context"

	"github.com/google/uuid"
)

// Enviar em nome da pessoa fora do pedido HTTP dela (mensagem agendada,
// ADR 0116): as mesmas conferências e o mesmo caminho do POST de mensagem.

// Outgoing é uma mensagem de texto pronta para sair. ID é o da mensagem que
// vai nascer: enviar de novo com o mesmo id não cria outra.
type Outgoing struct {
	ID             string
	Room           Room
	AuthorID       string
	Content        string
	ReplyToID      *string
	MentionRoleIDs []string
}

type messageIDKey struct{}

// WithMessageID decide o id da próxima mensagem criada com este contexto (a
// chave de idempotência de quem pode precisar repetir o envio).
func WithMessageID(ctx context.Context, id string) context.Context {
	return context.WithValue(ctx, messageIDKey{}, id)
}

// newMessageID: o id decidido por WithMessageID ou um novo.
func newMessageID(ctx context.Context) string {
	if id, ok := ctx.Value(messageIDKey{}).(string); ok && id != "" {
		return id
	}
	return uuid.New().String()
}

// roomWriter é o que o RoomSender usa do Service.
type roomWriter interface {
	replyTarget(ctx context.Context, replyToID *string, channelID, conversationID string) (*string, error)
	CreateChannelMessageWithRoles(ctx context.Context, channelID string, authorID string, content string, replyToID *string, attachmentIDs []string, stickerID *string, gifURL *string, gifMetadata *GifMetadata, mentionRoleIDs []string) (*Message, error)
	CreateConversationMessage(ctx context.Context, conversationID string, authorID string, content string, replyToID *string, attachmentIDs []string, stickerID *string, gifURL *string, gifMetadata *GifMetadata) (*Message, error)
}

// sendAccess: quem pode mandar mensagem na sala (ForwardRooms).
type sendAccess interface {
	CanSend(ctx context.Context, target Room, userID string, withFiles bool) error
}

type RoomSender struct {
	messages roomWriter
	access   sendAccess
	// command roda o texto se for um comando do canal (Handler.RunCommand).
	command func(ctx context.Context, channelID, userID, content string) bool
}

func NewRoomSender(messages *Service, access *ForwardRooms, command func(ctx context.Context, channelID, userID, content string) bool) *RoomSender {
	return &RoomSender{messages: messages, access: access, command: command}
}

// Check diz se a mensagem poderia sair agora, sem enviar: texto, acesso à sala
// e a mensagem respondida, nesta ordem.
func (s *RoomSender) Check(ctx context.Context, out Outgoing) error {
	if err := validateContent(out.Content, false); err != nil {
		return err
	}
	if err := s.access.CanSend(ctx, out.Room, out.AuthorID, false); err != nil {
		return err
	}
	_, err := s.messages.replyTarget(ctx, out.ReplyToID, out.Room.ChannelID, out.Room.ConversationID)
	return err
}

// Send confere tudo de novo e envia. Comando do canal roda e não vira mensagem.
func (s *RoomSender) Send(ctx context.Context, out Outgoing) error {
	if err := s.access.CanSend(ctx, out.Room, out.AuthorID, false); err != nil {
		return err
	}
	ctx = WithMessageID(ctx, out.ID)
	if out.Room.ChannelID == "" {
		_, err := s.messages.CreateConversationMessage(ctx, out.Room.ConversationID, out.AuthorID, out.Content, out.ReplyToID, nil, nil, nil, nil)
		return err
	}
	if s.command != nil && s.command(ctx, out.Room.ChannelID, out.AuthorID, out.Content) {
		return nil
	}
	_, err := s.messages.CreateChannelMessageWithRoles(ctx, out.Room.ChannelID, out.AuthorID, out.Content, out.ReplyToID, nil, nil, nil, nil, out.MentionRoleIDs)
	return err
}
