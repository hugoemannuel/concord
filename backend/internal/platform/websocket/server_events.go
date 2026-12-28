package websocket

import (
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/wsevent"
	"gin-quickstart/backend/internal/role"
	"gin-quickstart/backend/internal/server"
)

// Eventos do servidor: dados, membros, cargos e link de convite.

func (h *Hub) PublishServerUpdate(event server.UpdateEvent) {
	h.BroadcastToRoom("server:"+event.ServerID, wsevent.Marshal("server:update", event))
}

// PublishServerUpdateToUsers envia server:update pela sala user:<uid> de cada
// membro (reativação de servidor suspenso, quando ninguém está em server:<id>).
func (h *Hub) PublishServerUpdateToUsers(event server.UpdateEvent, userIDs []string) {
	payload := wsevent.Marshal("server:update", event)
	for _, uid := range userIDs {
		h.SendToUser(uid, payload)
	}
}

func (h *Hub) PublishServerDelete(event server.DeleteEvent) {
	h.BroadcastToRoom("server:"+event.ServerID, wsevent.Marshal("server:delete", event))
}

// PublishServerDeleteToUsers envia server:delete pela sala user:<uid> de cada
// membro (exclusão de servidor que estava suspenso, sem clientes em server:<id>).
func (h *Hub) PublishServerDeleteToUsers(event server.DeleteEvent, userIDs []string) {
	payload := wsevent.Marshal("server:delete", event)
	for _, uid := range userIDs {
		h.SendToUser(uid, payload)
	}
}

func (h *Hub) PublishMemberUpdate(event server.MemberJoinEvent) {
	h.BroadcastToRoom("server:"+event.ServerID, wsevent.Marshal("server:member:update", event))
}

// PublishMemberNickname: o apelido de alguém mudou; todo o servidor atualiza
// o nome na hora (lista de membros, chat, voz).
func (h *Hub) PublishMemberNickname(event server.NicknameEvent) {
	h.BroadcastToRoom("server:"+event.ServerID, wsevent.Marshal("server:member:nickname", event))
}

// PublishMemberJoin avisa o servidor e, com server:joined, os outros aparelhos de
// quem entrou, que ainda não estão na sala do servidor.
func (h *Hub) PublishMemberJoin(event server.MemberJoinEvent) {
	h.BroadcastToRoom("server:"+event.ServerID, wsevent.Marshal("server:member:join", event))
	h.SendToUser(event.Member.UserID, wsevent.Marshal("server:joined", map[string]string{"server_id": event.ServerID}))
}

func (h *Hub) PublishMemberLeave(event server.MemberLeaveEvent) {
	h.BroadcastToRoom("server:"+event.ServerID, wsevent.Marshal("server:member:leave", event))
}

// PublishMemberRemoved: saiu, foi expulso ou banido. Os outros veem o membro
// sair; quem saiu recebe server:removed e perde as salas do servidor.
func (h *Hub) PublishMemberRemoved(event server.MemberRemovedEvent) {
	h.BroadcastToRoom("server:"+event.ServerID, wsevent.Marshal("server:member:leave", server.MemberLeaveEvent{
		ServerID: event.ServerID,
		UserID:   event.UserID,
	}))
	h.SendToUser(event.UserID, wsevent.Marshal("server:removed", event))
	h.RevalidateServer(event.ServerID)
}

func (h *Hub) PublishRoleCreate(event role.RoleEvent) {
	h.BroadcastToRoom("server:"+event.ServerID, wsevent.Marshal("role:create", event))
}

func (h *Hub) PublishRoleUpdate(event role.RoleEvent) {
	h.BroadcastToRoom("server:"+event.ServerID, wsevent.Marshal("role:update", event))
}

func (h *Hub) PublishRoleDelete(event role.DeleteEvent) {
	h.BroadcastToRoom("server:"+event.ServerID, wsevent.Marshal("role:delete", event))
}

func (h *Hub) PublishRoleReorder(event role.ReorderEvent) {
	h.BroadcastToRoom("server:"+event.ServerID, wsevent.Marshal("role:reorder", event))
}

func (h *Hub) PublishMemberRoles(event role.MemberRolesEvent) {
	h.BroadcastToRoom("server:"+event.ServerID, wsevent.Marshal("server:member:roles", event))
}

// O server.Service avisa do link novo por aqui (type assertion no publisher).
var _ server.InviteCodePublisher = (*Hub)(nil)

// PublishInviteCode: o link de convite do servidor mudou ("Gerar novo link").
// Só quem pode convidar (CREATE_INVITE) recebe o código novo.
func (h *Hub) PublishInviteCode(serverID, code string) {
	snap := h.snapshot(serverID)
	if snap == nil {
		return
	}
	h.BroadcastToRoomFiltered("server:"+serverID, wsevent.Marshal("server:invite_code", map[string]string{
		"server_id": serverID,
		"code":      code,
	}), func(userID string) bool {
		return permission.Has(snap.Server(userID), permission.CreateInvite)
	})
}
