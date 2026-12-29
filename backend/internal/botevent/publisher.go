package botevent

import (
	"context"

	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/platform/websocket"
	"gin-quickstart/backend/internal/role"
	"gin-quickstart/backend/internal/server"
)

// Publisher é o hub dos apps com o barramento atrás: cada serviço publica como
// sempre, o app recebe primeiro e os bots depois, sem ninguém esperar. É um
// lugar só para todas as áreas (convite, moderação, boas-vindas, instalação...).
type Publisher struct {
	*websocket.Hub
	bus *Bus
}

func NewPublisher(hub *websocket.Hub, bus *Bus) *Publisher { return &Publisher{Hub: hub, bus: bus} }

func (p *Publisher) PublishMessageCreate(ev message.CreateEvent) {
	p.Hub.PublishMessageCreate(ev)
	e := messageEvent{serverID: ev.ServerID, channelID: ev.ChannelID, conversationID: ev.ConversationID, userIDs: ev.UserIDs, msg: ev.Message}
	p.bus.post(func(ctx context.Context, r *router) { r.message(ctx, MessageCreate, e) })
}

func (p *Publisher) PublishMessageUpdate(ev message.UpdateEvent) {
	p.Hub.PublishMessageUpdate(ev)
	e := messageEvent{serverID: ev.ServerID, channelID: ev.ChannelID, conversationID: ev.ConversationID, userIDs: ev.UserIDs, msg: ev.Message}
	p.bus.post(func(ctx context.Context, r *router) { r.message(ctx, MessageUpdate, e) })
}

func (p *Publisher) PublishMessageDelete(ev message.DeleteEvent) {
	p.Hub.PublishMessageDelete(ev)
	p.bus.post(func(ctx context.Context, r *router) { r.messageDeleted(ctx, ev) })
}

func (p *Publisher) PublishReactionAdd(ev message.ReactionEvent) {
	p.Hub.PublishReactionAdd(ev)
	p.bus.post(func(ctx context.Context, r *router) { r.reaction(ctx, ReactionAdd, ev) })
}

func (p *Publisher) PublishReactionRemove(ev message.ReactionEvent) {
	p.Hub.PublishReactionRemove(ev)
	p.bus.post(func(ctx context.Context, r *router) { r.reaction(ctx, ReactionRemove, ev) })
}

func (p *Publisher) PublishMemberJoin(ev server.MemberJoinEvent) {
	p.Hub.PublishMemberJoin(ev)
	if !ev.Quiet {
		p.PublishMemberArrived(ev)
	}
}

// PublishMemberArrived é a parte dos bots: os apps já souberam de quem entrou calado.
func (p *Publisher) PublishMemberArrived(ev server.MemberJoinEvent) {
	community := ev.Member.IsBot && !bot.IsBot(ev.Member.UserID)
	if community {
		p.installs(func(i *Installs) { i.add(ev.ServerID, ev.Member.UserID) })
	}
	p.bus.post(func(ctx context.Context, r *router) {
		if community {
			r.botJoined(ctx, ev.ServerID, ev.Member.UserID)
		}
		r.toServer(ev.ServerID, MemberJoin, "", MemberData{ServerID: ev.ServerID, Member: ev.Member}, except(ev.Member.UserID))
	})
}

func (p *Publisher) PublishMemberLeave(ev server.MemberLeaveEvent) {
	p.Hub.PublishMemberLeave(ev)
	p.memberLeft(ev.ServerID, ev.UserID)
}

func (p *Publisher) PublishMemberRemoved(ev server.MemberRemovedEvent) {
	p.Hub.PublishMemberRemoved(ev)
	p.memberLeft(ev.ServerID, ev.UserID)
}

func (p *Publisher) memberLeft(serverID, userID string) {
	wasBot := false
	p.installs(func(i *Installs) { wasBot = i.remove(serverID, userID) })
	p.bus.post(func(_ context.Context, r *router) {
		if wasBot {
			r.toBot(userID, ServerLeave, serverID, ServerLeaveData{ServerID: serverID})
		}
		r.toServer(serverID, MemberLeave, "", MemberLeaveData{ServerID: serverID, UserID: userID}, except(userID))
	})
}

func (p *Publisher) PublishMemberUpdate(ev server.MemberJoinEvent) {
	p.Hub.PublishMemberUpdate(ev)
	p.memberUpdated(ev.ServerID, ev.Member.UserID)
}

func (p *Publisher) PublishMemberNickname(ev server.NicknameEvent) {
	p.Hub.PublishMemberNickname(ev)
	p.memberUpdated(ev.ServerID, ev.UserID)
}

func (p *Publisher) PublishMemberRoles(ev role.MemberRolesEvent) {
	p.Hub.PublishMemberRoles(ev)
	p.memberUpdated(ev.ServerID, ev.UserID)
}

func (p *Publisher) memberUpdated(serverID, userID string) {
	p.bus.post(func(ctx context.Context, r *router) { r.memberUpdated(ctx, serverID, userID) })
}

func (p *Publisher) PublishChannelCreate(ev channel.CreateEvent) {
	p.Hub.PublishChannelCreate(ev)
	p.bus.post(func(ctx context.Context, r *router) { r.channelChanged(ctx, ChannelCreate, ChannelData(ev)) })
}

func (p *Publisher) PublishChannelUpdate(ev channel.CreateEvent) {
	p.Hub.PublishChannelUpdate(ev)
	p.bus.post(func(ctx context.Context, r *router) { r.channelChanged(ctx, ChannelUpdate, ChannelData(ev)) })
}

func (p *Publisher) PublishChannelDelete(ev channel.DeleteEvent) {
	p.Hub.PublishChannelDelete(ev)
	p.toServer(ev.ServerID, ChannelDelete, ChannelDeleteData{ServerID: ev.ServerID, ChannelID: ev.ChannelID})
}

func (p *Publisher) PublishRoleCreate(ev role.RoleEvent) {
	p.Hub.PublishRoleCreate(ev)
	p.toServer(ev.ServerID, RoleCreate, RoleData(ev))
}

func (p *Publisher) PublishRoleUpdate(ev role.RoleEvent) {
	p.Hub.PublishRoleUpdate(ev)
	p.toServer(ev.ServerID, RoleUpdate, RoleData(ev))
}

func (p *Publisher) PublishRoleDelete(ev role.DeleteEvent) {
	p.Hub.PublishRoleDelete(ev)
	p.toServer(ev.ServerID, RoleDelete, RoleDeleteData(ev))
}

func (p *Publisher) PublishServerUpdate(ev server.UpdateEvent) {
	p.Hub.PublishServerUpdate(ev)
	p.toServer(ev.ServerID, ServerUpdate, ServerData(ev))
}

// PublishServerDelete: o servidor já saiu do banco; quem estava nele vem da memória.
func (p *Publisher) PublishServerDelete(ev server.DeleteEvent) {
	p.Hub.PublishServerDelete(ev)
	var bots []string
	p.installs(func(i *Installs) { bots = i.dropServer(ev.ServerID) })
	p.bus.post(func(_ context.Context, r *router) {
		for _, botID := range bots {
			r.toBot(botID, ServerLeave, ev.ServerID, ServerLeaveData(ev))
		}
	})
}

// toServer: o que todo membro do servidor vê.
func (p *Publisher) toServer(serverID, typ string, payload any) {
	p.bus.post(func(_ context.Context, r *router) { r.toServer(serverID, typ, "", payload, nil) })
}

// installs muda a lista de bots na hora de publicar, para valer já no próximo evento.
func (p *Publisher) installs(change func(i *Installs)) {
	if r := p.bus.router.Load(); r != nil {
		change(r.installs)
	}
}
