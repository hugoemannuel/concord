package websocket

import (
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/wsevent"
	"gin-quickstart/backend/internal/report"
)

var _ report.Publisher = (*Hub)(nil)

// PublishServerReportsChanged avisa quem tem Administrator no servidor que a fila mudou.
func (h *Hub) PublishServerReportsChanged(serverID string) {
	snap := h.snapshot(serverID)
	if snap == nil {
		return
	}
	h.BroadcastToRoomFiltered("server:"+serverID, wsevent.Marshal("server:reports", map[string]string{
		"server_id": serverID,
	}), func(userID string) bool {
		return permission.Has(snap.Server(userID), permission.Administrator)
	})
}

// PublishSalinhaReportsChanged avisa o time da Salinha que a fila global mudou.
func (h *Hub) PublishSalinhaReportsChanged(userIDs []string) {
	raw := wsevent.Marshal("salinha:reports", map[string]any{})
	for _, userID := range userIDs {
		h.SendToUser(userID, raw)
	}
}
