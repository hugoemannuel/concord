package interaction

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/richmessage"

	"github.com/google/uuid"
)

// Efêmera: só quem usou vê, e nunca vai para o banco. Fica na memória para os
// botões dela funcionarem e para o bot poder trocá-la.

type ephemeral struct {
	botID  string
	userID string
	room   message.Room
	msg    message.Message
}

// sendEphemeral não pede Enviar mensagens ao bot, só que ele ainda esteja na sala.
func (s *Service) sendEphemeral(ctx context.Context, sess *session, c content) (*Message, error) {
	if !s.Commands.Sees(ctx, sess.room, sess.botID) {
		return nil, message.ErrNoRoomAccess
	}
	bot, err := s.Users.FindByID(ctx, sess.botID)
	if err != nil {
		return nil, err
	}
	msg := message.Message{
		ID: uuid.NewString(), AuthorID: sess.botID, CreatedAt: time.Now().UTC(),
		Author: &message.Author{
			ID: bot.ID, Username: bot.Username, DisplayName: bot.DisplayName, AvatarURL: bot.AvatarURL,
			NameStyle: bot.NameStyle, AvatarDecorationURL: bot.AvatarDecorationURL, IsBot: true,
		},
	}
	if sess.room.ChannelID != "" {
		msg.ChannelID = &sess.room.ChannelID
	} else {
		msg.ConversationID = &sess.room.ConversationID
	}
	if err := s.fill(ctx, sess.owner, &msg, c); err != nil {
		return nil, err
	}
	s.keep(&ephemeral{botID: sess.botID, userID: sess.user.ID, room: sess.room, msg: msg})
	out := &Message{Message: msg, Ephemeral: true}
	s.tell(sess, "reply", appEvent{Message: out})
	return out, nil
}

func (s *Service) editEphemeral(ctx context.Context, sess *session, id string, c content) (*Message, error) {
	if !s.Commands.Sees(ctx, sess.room, sess.botID) {
		return nil, message.ErrNoRoomAccess
	}
	e, ok := s.ephemerals.get(id)
	if !ok {
		return nil, message.ErrMessageNotFound
	}
	edited := *e
	if err := s.fill(ctx, sess.owner, &edited.msg, c); err != nil {
		return nil, err
	}
	now := time.Now().UTC()
	edited.msg.EditedAt = &now
	s.keep(&edited)
	out := &Message{Message: edited.msg, Ephemeral: true}
	s.tell(sess, "update", appEvent{Message: out})
	return out, nil
}

func (s *Service) keep(e *ephemeral) {
	raw, _ := json.Marshal(e.msg)
	s.ephemerals.putIn(e.botID, e.msg.ID, e, len(raw))
}

// fill põe na mensagem o que veio, com as regras de uma mensagem gravada: tamanho,
// alguma coisa para mostrar e imagens de fora só pela cópia do servidor.
func (s *Service) fill(ctx context.Context, owner string, msg *message.Message, c content) error {
	text := msg.Content
	if msg.ContentIsFallback {
		text = ""
	}
	if c.text != nil {
		text = *c.text
	}
	if size := utf8.RuneCountInString(text); size > message.MaxMessageLength {
		return richmessage.Invalid("content", fmt.Sprintf("tem %d letras; o máximo é %d", size, message.MaxMessageLength))
	}
	embeds := msg.Embeds
	if c.embeds != nil {
		embeds = *c.embeds
	}
	if strings.TrimSpace(text) == "" && len(embeds) == 0 {
		return richmessage.Invalid("content", "escreva um texto ou mande ao menos um embed")
	}
	if c.embeds != nil {
		embeds = s.Sender.LocalizeEmbeds(ctx, owner, embeds)
	}
	if c.components != nil {
		msg.Components = *c.components
	}
	msg.Embeds, msg.Content, msg.ContentIsFallback = embeds, text, false
	if strings.TrimSpace(text) == "" {
		msg.Content, msg.ContentIsFallback = richmessage.Fallback(embeds), true
	}
	return nil
}
