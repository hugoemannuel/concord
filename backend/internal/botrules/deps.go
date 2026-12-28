package botrules

import (
	"context"
	"time"

	"gin-quickstart/backend/internal/conversation"
	"gin-quickstart/backend/internal/interaction"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/ticket"
	"gin-quickstart/backend/internal/user"
)

// Store é o banco das regras (Repository).
type Store interface {
	Running(ctx context.Context, botID string) (map[string][]Rule, error)
	Mark(ctx context.Context, ruleID, reason string, at time.Time) error
	ClaimDue(ctx context.Context, now time.Time, limit int, next func(t Trigger) *time.Time) ([]Due, error)
	Count(ctx context.Context, botID, serverID, name string) (int64, error)
	Counter(ctx context.Context, botID, serverID, name string) (int64, error)
	ServerName(ctx context.Context, id string) (string, error)
	ChannelName(ctx context.Context, id string) (string, error)
	RoleServer(ctx context.Context, id string) (string, error)
}

// Permissions: o que o bot vê e pode (permission.Service).
type Permissions interface {
	Snapshot(ctx context.Context, serverID string) (*permission.Snapshot, error)
	ChannelPerms(ctx context.Context, channelID, userID string) (int64, error)
	ChannelServerID(ctx context.Context, channelID string) (string, error)
	ParentChannel(ctx context.Context, channelID string) string
}

// Sender publica em nome do bot, com as permissões dele (message.RichSender).
type Sender interface {
	Publish(ctx context.Context, p message.RichPost) (*message.Message, error)
}

// Messages reage e apaga (message.Service).
type Messages interface {
	AddChannelReaction(ctx context.Context, channelID, messageID, userID string, in message.ReactionInput) error
	AddConversationReaction(ctx context.Context, conversationID, messageID, userID string, in message.ReactionInput) error
	DeleteChannelMessage(ctx context.Context, channelID, messageID, userID string) error
}

// Roles dá e tira cargos com a hierarquia de quem age (role.Service).
type Roles interface {
	SetMemberRole(ctx context.Context, serverID, actorID, targetID, roleID string, add bool) ([]string, error)
}

// DMs abre a conversa pelas regras de quem pode escrever a quem (conversation.Service).
type DMs interface {
	GetOrCreateWith(ctx context.Context, userID, otherUserID string) (*conversation.Conversation, error)
}

// Tickets abre e fecha os canais de atendimento (ticket.Service).
type Tickets interface {
	Open(ctx context.Context, r ticket.Request) (ticket.Opened, error)
	Check(ctx context.Context, botID, channelID string) error
	Close(ctx context.Context, botID, channelID string) error
	Undo(ctx context.Context, botID, channelID string) error
}

type Members interface {
	FindMemberByUserID(ctx context.Context, serverID, userID string) (*server.ServerMember, error)
}

type Users interface {
	FindByID(ctx context.Context, id string) (*user.User, error)
}

// Presence mostra o bot online enquanto tem regra ligada (websocket.Hub).
type Presence interface {
	BotConnected(botID string)
	BotDisconnected(botID string)
}

// Responder responde uma interação (interaction.Service).
type Responder interface {
	Respond(ctx context.Context, id, token string, cb interaction.Callback) (*interaction.Message, error)
}

type Deps struct {
	Store    Store
	Perms    Permissions
	Sender   Sender
	Messages Messages
	Roles    Roles
	DMs      DMs
	Tickets  Tickets
	Members  Members
	Users    Users
	Presence Presence
}
