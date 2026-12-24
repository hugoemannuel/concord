package interaction

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/botevent"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/wsevent"
	"gin-quickstart/backend/internal/richmessage"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/user"
)

// Commands acha o comando e diz se o bot está na sala (botcommand.Service).
type Commands interface {
	Find(ctx context.Context, room message.Room, botID, name string) (botcommand.Command, error)
	Sees(ctx context.Context, room message.Room, botID string) bool
}

// Rooms: quem lê e quem escreve numa sala (message.ForwardRooms).
type Rooms interface {
	CanRead(ctx context.Context, room message.Room, userID string) error
	CanSend(ctx context.Context, room message.Room, userID string, withFiles bool) error
}

// Permissions: o servidor do canal visto pelas permissões (permission.Service).
type Permissions interface {
	ChannelSnapshot(ctx context.Context, channelID string) (*permission.Snapshot, error)
	ChannelPerms(ctx context.Context, channelID, userID string) (int64, error)
}

type Conversations interface {
	ConversationParticipantIDs(ctx context.Context, conversationID string) ([]string, error)
}

type Members interface {
	FindMemberByUserID(ctx context.Context, serverID, userID string) (*server.ServerMember, error)
}

type Users interface {
	FindByID(ctx context.Context, id string) (*user.User, error)
}

// Messages acha a mensagem do botão (message.Repository).
type Messages interface {
	FindByID(ctx context.Context, id string) (*message.Message, error)
}

// Sender publica em nome do bot, com as permissões dele (message.RichSender).
type Sender interface {
	Publish(ctx context.Context, p message.RichPost) (*message.Message, error)
	Edit(ctx context.Context, e message.RichEdit) (*message.Message, error)
	Delete(ctx context.Context, room message.Room, messageID, authorID string) error
	LocalizeEmbeds(ctx context.Context, ownerID string, embeds []richmessage.Embed) []richmessage.Embed
}

// Bots: para onde vai a interação de cada bot (botapp.Repository).
type Bots interface {
	InteractionTarget(ctx context.Context, botID string) (botapp.InteractionTarget, error)
	DisableInteractions(ctx context.Context, botID, url, reason string) error
}

// Apps leva os eventos ao app de quem usou (websocket.Hub).
type Apps interface {
	SendToUser(userID string, event []byte)
}

// Gateway: o bot está conectado? (botgateway.Gateway)
type Gateway interface {
	Wants(botID string) bool
}

// Bus entrega o evento ao bot conectado (botevent.Bus).
type Bus interface {
	SendTo(botID string, ev botevent.Event) bool
}

// Engine é o motor do bot sem código, que responde sem sair do servidor.
type Engine interface {
	// Handles: uma regra deste bot responde a esta interação. Rápido e sem banco.
	// Falso, ela segue para o endereço HTTP ou para o gateway do bot.
	Handles(botID string, ev Event) bool
	// Interact responde. Roda numa goroutine própria; ctx acaba no prazo. nil sem
	// erro = a resposta vem depois, por Service.Respond com ev.ID e ev.Token.
	Interact(ctx context.Context, botID string, ev Event) (*Callback, error)
}

type Deps struct {
	Commands      Commands
	Rooms         Rooms
	Perms         Permissions
	Conversations Conversations
	Members       Members
	Users         Users
	Messages      Messages
	Sender        Sender
	Bots          Bots
	Apps          Apps
	Gateway       Gateway
	Bus           Bus
	HTTP          Poster
}

// Service guarda as interações em aberto. Um processo só: o estado é memória.
type Service struct {
	Deps
	// ctx: o do servidor; as entregas não morrem com o pedido de quem usou.
	ctx        context.Context
	engine     Engine
	sessions   *bounded[*session]
	ephemerals *bounded[*ephemeral]
	calls      *httpCalls
	writes     *writeLimits
}

func NewService(ctx context.Context, deps Deps) *Service {
	ephemerals := newBounded[*ephemeral](maxEphemerals, maxEphemeralBytes, Lifetime)
	ephemerals.maxPerGroup = maxBotEphemeralBytes
	return &Service{
		Deps: deps, ctx: ctx, calls: newHTTPCalls(), writes: newWriteLimits(),
		sessions:   newBounded[*session](maxSessions, maxSessions, Lifetime),
		ephemerals: ephemerals,
	}
}

// SetEngine liga o motor do bot sem código (no boot).
func (s *Service) SetEngine(e Engine) { s.engine = e }

// appEvent é o corpo dos eventos interaction:* do app.
type appEvent struct {
	InteractionID    string       `json:"interaction_id"`
	ChannelID        string       `json:"channel_id,omitempty"`
	ConversationID   string       `json:"conversation_id,omitempty"`
	Message          *Message     `json:"message,omitempty"`
	DeletedMessageID string       `json:"deleted_message_id,omitempty"`
	Reason           string       `json:"reason,omitempty"`
	Bot              *BotIdentity `json:"bot,omitempty"`
	*Modal
}

// BotIdentity: quem abriu o modal.
type BotIdentity struct {
	ID          string  `json:"id"`
	DisplayName string  `json:"display_name"`
	AvatarURL   *string `json:"avatar_url"`
}

// tell manda um evento interaction:<name> ao app de quem usou.
func (s *Service) tell(sess *session, name string, ev appEvent) {
	ev.InteractionID, ev.ChannelID, ev.ConversationID = sess.id, sess.room.ChannelID, sess.room.ConversationID
	s.Apps.SendToUser(sess.user.ID, wsevent.Marshal("interaction:"+name, ev))
}

// recovered não deixa um pânico numa entrega derrubar o servidor.
func recovered(what string) {
	if err := recover(); err != nil {
		log.Printf("[interaction] pânico ao %s: %v", what, err)
	}
}
