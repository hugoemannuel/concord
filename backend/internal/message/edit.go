package message

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/expression"
)

var (
	ErrNotEditAuthor = errors.New("only the author can edit this message")
	// Mensagem do sistema (aniversário) e enquete não têm texto para editar.
	ErrNotEditable = errors.New("this message cannot be edited")
)

// editStore é o que a edição usa do repositório (no teste, um falso em memória).
type editStore interface {
	FindByID(ctx context.Context, id string) (*Message, error)
	MessageAttachmentIDs(ctx context.Context, messageID string) ([]string, error)
	HasPoll(ctx context.Context, messageID string) (bool, error)
	UpdateContent(ctx context.Context, u ContentUpdate) error
	AttachAttachments(ctx context.Context, messages []Message) error
}

// editedMentionEveryone decide o mention_everyone depois de uma edição. Editar
// nunca pinga ninguém de novo (o aviso já saiu, ou não saiu, quando a mensagem
// foi criada): sem ping antes, continua sem (@all incluído na edição é texto
// puro); com ping antes, fica o mesmo enquanto o texto ainda marcar aquele
// mesmo @all/@here e vira nil se ele sumiu (o destaque some junto). Nunca
// troca @here por @all, e não passa pelo anti-spam porque não avisa ninguém.
func editedMentionEveryone(original *string, content string) *string {
	if original == nil || !containsEveryone(content, *original) {
		return nil
	}
	kept := *original
	return &kept
}

// MessageEdit é a edição de uma mensagem do próprio autor, na sala dela.
type MessageEdit struct {
	Room      Room
	MessageID string
	AuthorID  string
	Content   *string
}

// Edit troca o texto da mensagem e avisa as mesmas salas do message:create.
// Mensagem de outra sala é ErrMessageNotFound; de outra pessoa,
// ErrNotEditAuthor. Com o mesmo texto não grava nem avisa. Diferente da mensagem
// nova, não reabre a DM para quem fechou.
func (s *Service) Edit(ctx context.Context, e MessageEdit) (*Message, error) {
	current, err := s.editTarget(ctx, e)
	if err != nil {
		return nil, err
	}
	content, err := s.editedContent(ctx, current, e)
	if err != nil {
		return nil, err
	}
	if content == current.Content {
		return s.reloadEdited(ctx, e.MessageID)
	}
	if err := s.edits.UpdateContent(ctx, ContentUpdate{
		ID: e.MessageID, AuthorID: e.AuthorID, Content: content,
		MentionEveryone: editedMentionEveryone(current.MentionEveryone, content),
		MentionRoles:    editedMentionRoles(current.MentionRoles, content),
	}); err != nil {
		return nil, err
	}
	msg, err := s.reloadEdited(ctx, e.MessageID)
	if err != nil {
		return nil, err
	}
	s.publishUpdate(ctx, msg)
	return msg, nil
}

// reloadEdited relê a mensagem, com os anexos.
func (s *Service) reloadEdited(ctx context.Context, messageID string) (*Message, error) {
	full, err := s.edits.FindByID(ctx, messageID)
	if err != nil {
		return nil, err
	}
	page := []Message{*full}
	if err := s.edits.AttachAttachments(ctx, page); err != nil {
		return nil, err
	}
	return &page[0], nil
}

func (s *Service) publishUpdate(ctx context.Context, msg *Message) {
	event := UpdateEvent{ChannelID: msg.ChannelID, ConversationID: msg.ConversationID, Message: *msg}
	switch {
	case msg.ChannelID != nil && s.channelResolver != nil:
		event.ServerID, _ = s.channelResolver.ChannelServerID(ctx, *msg.ChannelID)
	case msg.ConversationID != nil && s.convResolver != nil:
		event.UserIDs, _ = s.convResolver.ConversationParticipantIDs(ctx, *msg.ConversationID)
	}
	s.publisher.PublishMessageUpdate(event)
}

// editTarget: a mensagem que está na sala, é da pessoa e pode ser editada.
func (s *Service) editTarget(ctx context.Context, e MessageEdit) (*Message, error) {
	current, err := s.edits.FindByID(ctx, e.MessageID)
	if err != nil || !SameRoomTarget(current, e.Room.ChannelID, e.Room.ConversationID) {
		return nil, ErrMessageNotFound
	}
	if current.AuthorID != e.AuthorID {
		return nil, ErrNotEditAuthor
	}
	if err := s.checkEditable(ctx, current); err != nil {
		return nil, err
	}
	return current, nil
}

// editedContent confere o texto novo e o devolve como pode sair: editar passa
// pela mesma regra de emojis de enviar.
func (s *Service) editedContent(ctx context.Context, current *Message, e MessageEdit) (string, error) {
	attachmentIDs, err := s.edits.MessageAttachmentIDs(ctx, current.ID)
	if err != nil {
		return "", err
	}
	hasMedia := len(attachmentIDs) > 0 || current.StickerID != nil || current.GifURL != nil
	if err := validateContent(*e.Content, hasMedia); err != nil {
		return "", err
	}
	return s.expressions.message(ctx, s.editDestination(ctx, e.Room.ChannelID), e.AuthorID, *e.Content, nil)
}

// editDestination: o destino da mensagem editada (sem canal, é DM ou grupo).
func (s *Service) editDestination(ctx context.Context, channelID string) expression.Destination {
	if channelID == "" {
		return expression.Destination{}
	}
	return s.channelDestination(ctx, channelID)
}

// checkEditable: só texto comum (nada de mensagem do sistema, convite para a
// call, encaminhada nem enquete).
func (s *Service) checkEditable(ctx context.Context, current *Message) error {
	if current.SystemKind != nil || current.CallInvite != nil || current.ForwardedFrom != nil {
		return ErrNotEditable
	}
	hasPoll, err := s.edits.HasPoll(ctx, current.ID)
	if err != nil {
		return err
	}
	if hasPoll {
		return ErrNotEditable
	}
	return nil
}
