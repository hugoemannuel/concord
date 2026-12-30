package websocket

import (
	"gin-quickstart/backend/internal/joinrequest"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/wsevent"
)

var _ joinrequest.Publisher = (*Hub)(nil)

// PublishJoinRequestsChanged: a lista de pedidos de entrada do servidor mudou.
// Só quem tem Administrador (ou é o dono) recebe; o app relê a lista.
func (h *Hub) PublishJoinRequestsChanged(serverID string) {
	snap := h.snapshot(serverID)
	if snap == nil {
		return
	}
	h.BroadcastToRoomFiltered("server:"+serverID, wsevent.Marshal("server:join_requests", map[string]string{
		"server_id": serverID,
	}), func(userID string) bool {
		return permission.Has(snap.Server(userID), permission.Administrator)
	})
}

// PublishJoinRequestResolved: o pedido de userID foi aceito ou recusado.
func (h *Hub) PublishJoinRequestResolved(userID, serverID string, approved bool) {
	h.SendToUser(userID, wsevent.Marshal("join_request:resolved", map[string]any{
		"server_id": serverID,
		"approved":  approved,
	}))
}
