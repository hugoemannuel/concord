package message

import (
	"context"
	"errors"
	"maps"

	"gin-quickstart/backend/internal/expression"
	"gin-quickstart/backend/internal/richmessage"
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

// MessageEdit é a edição de uma mensagem do próprio autor, na sala dela. O que é
// nil fica como está.
type MessageEdit struct {
	Room      Room
	MessageID string
	AuthorID  string
	Content   *string
	// Embeds e Components (vazio tira): só bot e webhook.
	Embeds     *[]richmessage.Embed
	Components *[]richmessage.Row
	// Images e Mentions: como em RichContent. Editar nunca avisa ninguém; Mentions
	// só decide se o "@nick" aparece como menção.
	Images   map[string]string
	Mentions *richmessage.Mentions
}

// onlyContent: a edição de uma pessoa, que só troca o texto.
func (e MessageEdit) onlyContent() bool {
	return e.Content != nil && e.Embeds == nil && e.Components == nil && e.Mentions == nil
}

// Edit troca o conteúdo da mensagem e avisa as mesmas salas do message:create.
// Mensagem de outra sala é ErrMessageNotFound; de outra pessoa,
// ErrNotEditAuthor. Com o mesmo texto não grava nem avisa. Diferente da mensagem
// nova, não reabre a DM para quem fechou.
func (s *Service) Edit(ctx context.Context, e MessageEdit) (*Message, error) {
	current, err := s.editTarget(ctx, e)
	if err != nil {
		return nil, err
	}
	if e.Embeds != nil {
		// Baixar imagem demora: relê depois, para não gravar por cima de outra edição.
		e.Embeds = s.editedEmbeds(ctx, current, e)
		if current, err = s.editTarget(ctx, e); err != nil {
			return nil, err
		}
	}
	content, rich, err := s.editedMessage(ctx, current, e)
	if err != nil {
		return nil, err
	}
	if e.onlyContent() && content == current.Content {
		return s.reloadEdited(ctx, e.MessageID)
	}
	if err := s.edits.UpdateContent(ctx, ContentUpdate{
		ID: e.MessageID, AuthorID: e.AuthorID, Content: content, Rich: rich,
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

// editedMessage: o texto e a parte rica depois da edição, já conferidos.
func (s *Service) editedMessage(ctx context.Context, current *Message, e MessageEdit) (string, Rich, error) {
	rich := e.richAfter(current)
	content := e.contentAfter(current)
	hasMedia, err := s.keepsMedia(ctx, current)
	if err != nil {
		return "", rich, err
	}
	if err := validateContent(content, hasMedia || len(rich.Embeds) > 0); err != nil {
		return "", rich, explain(err, content, current.Author != nil && current.Author.IsBot)
	}
	// Editar passa pela mesma regra de emojis de enviar.
	content, err = s.expressions.message(ctx, s.editDestination(ctx, e.Room.ChannelID), e.AuthorID, content, nil)
	if err != nil {
		return "", rich, err
	}
	content, rich = rich.withFallback(content)
	return content, rich, nil
}

// contentAfter: o texto que o autor quer; sem trocar, o que ele mandou (a reserva
// do embed não é texto dele).
func (e MessageEdit) contentAfter(current *Message) string {
	switch {
	case e.Content != nil:
		return *e.Content
	case current.ContentIsFallback:
		return ""
	}
	return current.Content
}

// editedEmbeds: os embeds novos com as imagens guardadas. As que a mensagem já tinha
// são aproveitadas, inclusive a que veio como arquivo do envio.
func (s *Service) editedEmbeds(ctx context.Context, current *Message, e MessageEdit) *[]richmessage.Embed {
	images := richmessage.Proxies(current.Embeds)
	maps.Copy(images, e.Images)
	owner := s.imageOwner(ctx, e.Room, e.AuthorID)
	embeds := s.rich.localize(ctx, owner, RichContent{Embeds: *e.Embeds, Images: images}).Embeds
	return &embeds
}

// richAfter: os embeds e botões depois da edição.
func (e MessageEdit) richAfter(current *Message) Rich {
	rich := current.Rich
	if e.Embeds != nil {
		rich.Embeds = *e.Embeds
	}
	if e.Components != nil {
		rich.Components = *e.Components
	}
	if current.Author != nil {
		// A foto só desta mensagem continua em uso (linkImages).
		rich.Persona.AvatarURL = orEmpty(current.Author.AvatarURL)
	}
	rich.SuppressMentions = current.SuppressMentions && !current.ContentIsFallback
	if e.Mentions != nil {
		rich.SuppressMentions = !e.Mentions.Users
	}
	rich.ContentIsFallback = false
	return rich
}

// keepsMedia: a mensagem tem anexo, figurinha ou GIF (que a edição não mexe).
func (s *Service) keepsMedia(ctx context.Context, current *Message) (bool, error) {
	if current.StickerID != nil || current.GifURL != nil {
		return true, nil
	}
	attachmentIDs, err := s.edits.MessageAttachmentIDs(ctx, current.ID)
	return len(attachmentIDs) > 0, err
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
