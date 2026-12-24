package botevent

import (
	"context"
	"log"
	"slices"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/server"
)

// Permissions: o que cada bot vê (permission.Service).
type Permissions interface {
	Snapshot(ctx context.Context, serverID string) (*permission.Snapshot, error)
	ChannelPerms(ctx context.Context, channelID, userID string) (int64, error)
	ChannelServerID(ctx context.Context, channelID string) (string, error)
	// ParentChannel: o canal do tópico; o próprio id num canal comum.
	ParentChannel(ctx context.Context, channelID string) string
}

// Reader diz se o bot lê as mensagens do servidor (botapp.Access).
type Reader interface {
	Reads(ctx context.Context, botID, serverID string) (bool, error)
}

// Mentions acha quem o texto cita pelo @ (push.Mentions).
type Mentions interface {
	MentionedUserIDs(ctx context.Context, serverID string, m message.Message) ([]string, error)
}

// Conversations: quem está numa DM ou grupo.
type Conversations interface {
	ConversationParticipantIDs(ctx context.Context, conversationID string) ([]string, error)
}

// Members lê um membro como a API o mostra.
type Members interface {
	FindMemberByUserID(ctx context.Context, serverID, userID string) (*server.ServerMember, error)
}

type Servers interface {
	FindByID(ctx context.Context, id string) (*server.Server, error)
}

type Deps struct {
	Installs      InstallStore
	Perms         Permissions
	Reader        Reader
	Mentions      Mentions
	Conversations Conversations
	Members       Members
	Servers       Servers
}

// router acha os bots que recebem cada acontecimento. Toda a regra de quem vê o
// quê fica aqui e em message_router.go; na dúvida (erro), o bot não recebe.
type router struct {
	Deps
	bus      *Bus
	installs *Installs
}

// bots do servidor que alguém atende agora.
func (r *router) bots(serverID string) []string {
	return slices.DeleteFunc(r.installs.In(serverID), func(id string) bool { return !r.bus.wants(id) })
}

// toServer manda a todos os bots do servidor que allow aceita (nil = todos).
func (r *router) toServer(serverID, typ, channelID string, payload any, allow func(botID string) bool) {
	ev := NewEvent(typ, payload)
	ev.ServerID, ev.ChannelID = serverID, channelID
	for _, botID := range r.bots(serverID) {
		if allow == nil || allow(botID) {
			r.bus.SendTo(botID, ev)
		}
	}
}

// except: todos menos este (o próprio bot recebe server.join e server.leave).
func except(userID string) func(string) bool {
	return func(botID string) bool { return botID != userID }
}

func (r *router) toBot(botID, typ, serverID string, payload any) {
	ev := NewEvent(typ, payload)
	ev.ServerID = serverID
	r.bus.SendTo(botID, ev)
}

// canView: o bot abre o canal ou o tópico (privado e 18+ ficam de fora).
func (r *router) canView(ctx context.Context, channelID, botID string) bool {
	perms, err := r.Perms.ChannelPerms(ctx, channelID, botID)
	return err == nil && permission.Has(perms, permission.ViewChannel)
}

func (r *router) reads(ctx context.Context, serverID, botID string) bool {
	reads, err := r.Reader.Reads(ctx, botID, serverID)
	if err != nil {
		log.Printf("[botevent] leitura de %s em %s: %v", botID, serverID, err)
	}
	return err == nil && reads
}

// memberUpdated relê o membro (o apelido, os cargos ou o perfil mudou).
func (r *router) memberUpdated(ctx context.Context, serverID, userID string) {
	if len(r.bots(serverID)) == 0 {
		return
	}
	member, err := r.Members.FindMemberByUserID(ctx, serverID, userID)
	if err != nil {
		return // saiu nesse meio-tempo: o member.leave avisa
	}
	r.toServer(serverID, MemberUpdate, "", MemberData{ServerID: serverID, Member: *member}, nil)
}

// botJoined conta ao bot em que servidor ele entrou.
func (r *router) botJoined(ctx context.Context, serverID, botID string) {
	if !r.bus.wants(botID) {
		return
	}
	s, err := r.Servers.FindByID(ctx, serverID)
	if err != nil {
		log.Printf("[botevent] servidor %s: %v", serverID, err)
		return
	}
	r.toBot(botID, ServerJoin, serverID, ServerData{ServerID: serverID, Server: *s})
}

// channelChanged: só para o bot que vê o canal na lista.
func (r *router) channelChanged(ctx context.Context, typ string, data ChannelData) {
	if len(r.bots(data.ServerID)) == 0 {
		return
	}
	snap, err := r.Perms.Snapshot(ctx, data.ServerID)
	if err != nil {
		return
	}
	r.toServer(data.ServerID, typ, data.Channel.ID, data, func(botID string) bool { return snap.CanList(data.Channel.ID, botID) })
}
