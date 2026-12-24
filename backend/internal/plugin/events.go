package plugin

import "gin-quickstart/backend/internal/platform/wsevent"

const (
	// EventChanged avisa os clientes que a lista de plugins mudou.
	EventChanged = "plugins:changed"
	// EventReviewed avisa o autor que o time decidiu sobre um plugin dele.
	EventReviewed = "plugins:reviewed"
	// EventStorage avisa que uma chave do servidor mudou (sem o valor).
	EventStorage = "plugin:storage"
)

// Publisher entrega eventos em tempo real a uma sala do Hub.
type Publisher interface {
	BroadcastToRoom(room string, event []byte)
}

// emitChanged avisa a sala que os plugins de serverID mudaram.
func emitChanged(pub Publisher, room, serverID string) {
	pub.BroadcastToRoom(room, wsevent.Marshal(EventChanged, map[string]string{"server_id": serverID}))
}

func emitServers(pub Publisher, serverIDs []string) {
	for _, id := range serverIDs {
		emitChanged(pub, "server:"+id, id)
	}
}
