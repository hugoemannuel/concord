package plugin

import "gin-quickstart/backend/internal/platform/wsevent"

// Publisher entrega eventos em tempo real a uma sala do Hub.
type Publisher interface {
	BroadcastToRoom(room string, event []byte)
}

// emitChanged avisa a sala que os plugins de serverID mudaram.
func emitChanged(pub Publisher, room, serverID string) {
	pub.BroadcastToRoom(room, wsevent.Marshal(EventChanged, map[string]string{"server_id": serverID}))
}
