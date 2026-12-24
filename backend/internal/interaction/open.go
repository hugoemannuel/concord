package interaction

import (
	"context"
	"encoding/json"
	"errors"
	"slices"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
)

// Input é o que o app manda: um comando, um botão (ou lista) ou um modal.
type Input struct {
	Type string `json:"type"`

	BotID   string                     `json:"bot_id"`
	Command string                     `json:"command"`
	Options map[string]json.RawMessage `json:"options"`

	MessageID string `json:"message_id"`
	CustomID  string `json:"custom_id"`
	// Values: a lista de escolhas (component) ou os campos por id (modal).
	Values        json.RawMessage `json:"values"`
	InteractionID string          `json:"interaction_id"`
}

// Opened é uma interação aberta. Deliver leva ao bot; chame depois de responder o
// pedido, para o app saber o id antes de os eventos chegarem.
type Opened struct {
	ID      string
	Deliver func()
}

// Open confere quem pode o quê e abre a interação. O bot precisa estar na sala.
func (s *Service) Open(ctx context.Context, room message.Room, userID string, in Input) (Opened, error) {
	if err := s.allowed(ctx, room, userID, in.Type); err != nil {
		return Opened{}, err
	}
	sess, ev, err := s.use(ctx, room, userID, in)
	if err != nil {
		return Opened{}, err
	}
	target, err := s.Bots.InteractionTarget(ctx, sess.botID)
	if errors.Is(err, botapp.ErrNotFound) || err == nil && !s.Commands.Sees(ctx, room, sess.botID) {
		return Opened{}, ErrBotGone
	}
	if err != nil {
		return Opened{}, err
	}
	if err := s.describe(ctx, room, userID, &ev); err != nil {
		return Opened{}, err
	}
	sess.user, sess.room, sess.owner = ev.User, room, sess.botID
	if ev.ServerID != "" {
		sess.owner = ev.ServerID
	}
	s.start(sess)
	ev.ID, ev.Token, ev.Type, ev.BotID = sess.id, sess.token, in.Type, sess.botID
	return Opened{ID: sess.id, Deliver: func() { s.deliver(sess, target, ev) }}, nil
}

// allowed: comando pede ver a sala e escrever nela. Botão, lista e modal pedem só
// ver (o de cargo costuma ficar num canal em que ninguém escreve), menos de quem
// ainda não aceitou as regras do servidor, que também não reage nem vota.
func (s *Service) allowed(ctx context.Context, room message.Room, userID, typ string) error {
	if typ == TypeCommand {
		return s.Rooms.CanSend(ctx, room, userID, false)
	}
	if err := s.Rooms.CanRead(ctx, room, userID); err != nil || room.ChannelID == "" {
		return err
	}
	if err := permission.Refusal(ctx, s.Perms, room.ChannelID, userID); errors.Is(err, permission.ErrRulesPending) {
		return err
	}
	return nil
}

// use lê a parte de cada tipo: de que bot é e o que a pessoa fez.
func (s *Service) use(ctx context.Context, room message.Room, userID string, in Input) (*session, Event, error) {
	switch in.Type {
	case TypeCommand:
		return s.useCommand(ctx, room, userID, in)
	case TypeComponent:
		return s.useComponent(ctx, room, userID, in)
	case TypeModal:
		return s.useModal(ctx, room, userID, in)
	}
	return nil, Event{}, ErrInvalidUse
}

func (s *Service) useCommand(ctx context.Context, room message.Room, userID string, in Input) (*session, Event, error) {
	command, err := s.Commands.Find(ctx, room, in.BotID, in.Command)
	if err != nil {
		return nil, Event{}, err
	}
	p, err := s.placesFor(ctx, room, userID)
	if err != nil {
		return nil, Event{}, err
	}
	options, err := readOptions(command.Options, in.Options, p)
	if err != nil {
		return nil, Event{}, err
	}
	return &session{botID: in.BotID, command: command.Name}, Event{Command: &CommandUse{Name: command.Name, Options: options}}, nil
}

func (s *Service) useComponent(ctx context.Context, room message.Room, userID string, in Input) (*session, Event, error) {
	msg, err := s.pressed(ctx, room, userID, in)
	if err != nil {
		return nil, Event{}, err
	}
	used, err := press(msg.Components, in.CustomID, in.Values)
	if err != nil {
		return nil, Event{}, err
	}
	source := &messageRef{id: msg.ID, ephemeral: msg.Ephemeral}
	return &session{botID: msg.AuthorID, source: source}, Event{Component: used, Message: msg}, nil
}

// pressed é a mensagem do botão: uma efêmera desta pessoa ou uma mensagem da sala.
func (s *Service) pressed(ctx context.Context, room message.Room, userID string, in Input) (*Message, error) {
	if e, ok := s.ephemerals.get(in.MessageID); ok && e.userID == userID && e.room == room {
		return &Message{Message: e.msg, Ephemeral: true}, nil
	}
	if in.InteractionID != "" {
		return nil, ErrExpired
	}
	msg, err := s.Messages.FindByID(ctx, in.MessageID)
	if err != nil || !message.SameRoomTarget(msg, room.ChannelID, room.ConversationID) {
		return nil, ErrComponentNotFound
	}
	return &Message{Message: forBot(*msg)}, nil
}

// forBot tira da mensagem do bot o texto da que ela respondeu: quem o escreveu pode
// não ter falado com o bot, que talvez não leia as mensagens deste servidor.
func forBot(msg message.Message) message.Message {
	if msg.ReplyTo != nil && msg.ReplyTo.AuthorID != msg.AuthorID {
		quote := *msg.ReplyTo
		quote.Content = ""
		msg.ReplyTo = &quote
	}
	return msg
}

func (s *Service) useModal(ctx context.Context, room message.Room, userID string, in Input) (*session, Event, error) {
	opener, ok := s.sessions.get(in.InteractionID)
	if !ok || opener.user.ID != userID || opener.room != room {
		return nil, Event{}, ErrExpired
	}
	opener.mu.Lock()
	modal := opener.modal
	opener.mu.Unlock()
	if modal == nil || modal.CustomID != in.CustomID {
		return nil, Event{}, ErrExpired
	}
	values, err := modal.read(in.Values)
	if err != nil {
		return nil, Event{}, err
	}
	ev := Event{Modal: &ModalUse{CustomID: modal.CustomID, Values: values}}
	if opener.source != nil {
		ev.Message = s.sourceMessage(ctx, room, *opener.source)
	}
	return &session{botID: opener.botID, command: opener.command, source: opener.source, fromModal: true}, ev, nil
}

// sourceMessage é a mensagem do botão que abriu o modal; nil se ela já se foi.
func (s *Service) sourceMessage(ctx context.Context, room message.Room, ref messageRef) *Message {
	if ref.ephemeral {
		if e, ok := s.ephemerals.get(ref.id); ok {
			return &Message{Message: e.msg, Ephemeral: true}
		}
		return nil
	}
	msg, err := s.Messages.FindByID(ctx, ref.id)
	if err != nil || !message.SameRoomTarget(msg, room.ChannelID, room.ConversationID) {
		return nil
	}
	return &Message{Message: forBot(*msg)}
}

// describe preenche quem usou e onde.
func (s *Service) describe(ctx context.Context, room message.Room, userID string, ev *Event) error {
	u, err := s.Users.FindByID(ctx, userID)
	if err != nil {
		return err
	}
	ev.User = User{ID: u.ID, Username: u.Username, DisplayName: u.DisplayName}
	ev.ChannelID, ev.ConversationID = room.ChannelID, room.ConversationID
	if room.ChannelID == "" {
		return nil
	}
	snap, err := s.Perms.ChannelSnapshot(ctx, room.ChannelID)
	if err != nil {
		return err
	}
	member, err := s.Members.FindMemberByUserID(ctx, snap.ServerID, userID)
	if err != nil {
		return err
	}
	perms, err := s.Perms.ChannelPerms(ctx, room.ChannelID, userID)
	if err != nil {
		return err
	}
	ev.ServerID = snap.ServerID
	ev.Member = &Member{Nickname: member.Nickname, RoleIDs: append([]string{}, member.RoleIDs...), Permissions: perms}
	return nil
}

func (s *Service) placesFor(ctx context.Context, room message.Room, userID string) (places, error) {
	if room.ChannelID == "" {
		ids, err := s.Conversations.ConversationParticipantIDs(ctx, room.ConversationID)
		return conversationPlaces{ids}, err
	}
	snap, err := s.Perms.ChannelSnapshot(ctx, room.ChannelID)
	return serverPlaces{snap, userID}, err
}

// serverPlaces: membros, cargos e os canais que a pessoa vê.
type serverPlaces struct {
	snap   *permission.Snapshot
	viewer string
}

func (p serverPlaces) hasUser(id string) bool    { return p.snap.IsMember(id) }
func (p serverPlaces) hasChannel(id string) bool { return p.snap.CanView(id, p.viewer) }
func (p serverPlaces) hasRole(id string) bool    { _, ok := p.snap.Roles[id]; return ok }

// conversationPlaces: numa DM só há as pessoas dela.
type conversationPlaces struct{ participants []string }

func (p conversationPlaces) hasUser(id string) bool {
	return slices.Contains(p.participants, id)
}
func (conversationPlaces) hasChannel(string) bool { return false }
func (conversationPlaces) hasRole(string) bool    { return false }
