package interaction

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/richmessage"
)

// Respond é a primeira resposta do bot, pela API ou pelo motor. Devolve a mensagem
// que nasceu ou mudou, se houve.
func (s *Service) Respond(ctx context.Context, id, token string, cb Callback) (*Message, error) {
	sess, err := s.find(id, token)
	if err != nil {
		return nil, err
	}
	return s.answer(ctx, sess, cb)
}

// answer trata a resposta. Com erro, a interação continua à espera: dá para o bot
// corrigir e mandar de novo dentro dos 3 segundos.
func (s *Service) answer(ctx context.Context, sess *session, cb Callback) (*Message, error) {
	sess.mu.Lock()
	defer sess.mu.Unlock()
	switch sess.state {
	case closed:
		return nil, ErrNotFound
	case deferred, answered:
		return nil, ErrAlreadyAnswered
	}
	switch cb.Type {
	case Reply:
		return s.reply(ctx, sess, cb.Data)
	case Defer:
		sess.state, sess.hidden = deferred, cb.Data.Ephemeral
		s.tell(sess, "deferred", appEvent{})
		return nil, nil
	case Update:
		return s.updateSource(ctx, sess, cb.Data)
	case DeferUpdate:
		return nil, s.keepSource(sess)
	case OpenModal:
		return nil, s.openModal(ctx, sess, cb.Data)
	}
	return nil, ErrInvalidType
}

func (s *Service) reply(ctx context.Context, sess *session, d Data) (*Message, error) {
	c, err := d.content()
	if err != nil {
		return nil, err
	}
	return s.sendOriginal(ctx, sess, c, d.Ephemeral)
}

// sendOriginal manda a mensagem que passa a ser a @original.
func (s *Service) sendOriginal(ctx context.Context, sess *session, c content, ephemeral bool) (*Message, error) {
	msg, err := s.send(ctx, sess, c, ephemeral)
	if err != nil {
		return nil, err
	}
	sess.original = &messageRef{id: msg.ID, ephemeral: ephemeral}
	s.settle(sess, ephemeral)
	return msg, nil
}

// settle marca como respondida. silent: outro evento já disse isso ao app.
func (s *Service) settle(sess *session, silent bool) {
	sess.state = answered
	if !silent {
		s.tell(sess, "update", appEvent{})
	}
}

// updateSource troca a mensagem do botão.
func (s *Service) updateSource(ctx context.Context, sess *session, d Data) (*Message, error) {
	if sess.source == nil {
		return nil, ErrNoSource
	}
	c, err := d.content()
	if err != nil {
		return nil, err
	}
	msg, err := s.edit(ctx, sess, *sess.source, c)
	if err != nil {
		return nil, err
	}
	sess.original = sess.source
	s.settle(sess, sess.source.ephemeral)
	return msg, nil
}

func (s *Service) keepSource(sess *session) error {
	if sess.source == nil {
		return ErrNoSource
	}
	sess.original = sess.source
	s.settle(sess, false)
	return nil
}

func (s *Service) openModal(ctx context.Context, sess *session, d Data) error {
	if sess.fromModal {
		return ErrModalInModal
	}
	modal, err := parseModal(d)
	if err != nil {
		return err
	}
	bot, err := s.Users.FindByID(ctx, sess.botID)
	if err != nil {
		return err
	}
	sess.modal = modal
	sess.state = answered
	s.tell(sess, "modal", appEvent{Bot: &BotIdentity{ID: bot.ID, DisplayName: bot.DisplayName, AvatarURL: bot.AvatarURL}, Modal: modal})
	return nil
}

// send manda uma mensagem nova: efêmera, só para quem usou, ou na sala.
func (s *Service) send(ctx context.Context, sess *session, c content, ephemeral bool) (*Message, error) {
	if sess.sent >= maxMessages {
		return nil, ErrTooManyMessages
	}
	var msg *Message
	var err error
	if ephemeral {
		msg, err = s.sendEphemeral(ctx, sess, c)
	} else {
		msg, err = s.publish(ctx, sess, c)
	}
	if err == nil {
		sess.sent++
	}
	return msg, err
}

// publish põe a mensagem na sala com as permissões do bot. A resposta de um
// comando mostra quem o usou; a de um botão responde à mensagem dele.
func (s *Service) publish(ctx context.Context, sess *session, c content) (*Message, error) {
	mentions := richmessage.DefaultMentions()
	if c.mentions != nil {
		mentions = *c.mentions
	}
	post := message.RichPost{
		Room: sess.room, AuthorID: sess.botID, Content: orZero(c.text), Embeds: orZero(c.embeds), Components: orZero(c.components),
		Mentions: mentions, MentionRoleIDs: c.roleIDs, NoSlowmode: true,
	}
	if sess.command != "" {
		u := sess.user
		post.Interaction = &message.Interaction{ID: sess.id, Command: sess.command, User: message.InteractionUser{ID: u.ID, Username: u.Username, DisplayName: u.DisplayName}}
	} else if sess.source != nil && !sess.source.ephemeral {
		post.ReplyToID = &sess.source.id
	}
	place := sess.botID + "|" + sess.room.ChannelID + sess.room.ConversationID
	if wait, ok := s.writes.public.Allow(place); !ok {
		return nil, &LimitError{wait}
	}
	msg, err := s.Sender.Publish(ctx, post)
	if errors.Is(err, message.ErrInvalidReply) { // a mensagem do botão já foi apagada
		post.ReplyToID = nil
		msg, err = s.Sender.Publish(ctx, post)
	}
	if err != nil {
		s.writes.public.Undo(place)
		return nil, err
	}
	return &Message{Message: forBot(*msg)}, nil
}

// edit troca uma mensagem do bot; o que não veio fica como está.
func (s *Service) edit(ctx context.Context, sess *session, ref messageRef, c content) (*Message, error) {
	if ref.ephemeral {
		return s.editEphemeral(ctx, sess, ref.id, c)
	}
	msg, err := s.Sender.Edit(ctx, message.RichEdit{
		Room: sess.room, MessageID: ref.id, AuthorID: sess.botID,
		Content: c.text, Embeds: c.embeds, Components: c.components, Mentions: c.mentions,
	})
	if err != nil {
		return nil, err
	}
	return &Message{Message: forBot(*msg)}, nil
}
