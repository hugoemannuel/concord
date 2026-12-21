package websocket

import (
	"strings"

	"gin-quickstart/backend/internal/permission"
)

// RevalidateServer tira das salas do servidor, dos canais e dos tópicos quem
// deixou de ter acesso (mudança de cargo, canal virou privado, expulsão,
// banimento).
func (h *Hub) RevalidateServer(serverID string) {
	snap := h.snapshot(serverID)
	if snap == nil {
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()

	serverRoom := "server:" + serverID
	h.dropFromRoomLocked(serverRoom, func(userID string) bool { return !snap.IsMember(userID) })
	for _, room := range h.channelRoomsLocked(snap) {
		channelID := strings.TrimPrefix(room, "channel:")
		h.dropFromRoomLocked(room, func(userID string) bool { return !snap.CanView(channelID, userID) })
	}
}

// channelRoomsLocked: as salas abertas dos canais e tópicos do servidor.
func (h *Hub) channelRoomsLocked(snap *permission.Snapshot) []string {
	var rooms []string
	for room := range h.rooms {
		if channelID, ok := strings.CutPrefix(room, "channel:"); ok && snap.Owns(channelID) {
			rooms = append(rooms, room)
		}
	}
	return rooms
}

// dropFromRoomLocked tira da sala as conexões de quem lost aceita.
func (h *Hub) dropFromRoomLocked(room string, lost func(userID string) bool) {
	for client := range h.rooms[room] {
		if lost(client.userID) {
			h.removeFromRoomLocked(client, room)
		}
	}
}
