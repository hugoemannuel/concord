package websocket

// BroadcastToRoomsExcept entrega o evento uma vez por conexão presente em
// qualquer das salas, pulando as conexões de exceptUserID.
func (h *Hub) BroadcastToRoomsExcept(rooms []string, exceptUserID string, event []byte) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	// Uma sala só (canal) não tem como repetir conexão.
	var sent map[*Client]struct{}
	if len(rooms) > 1 {
		sent = make(map[*Client]struct{})
	}
	for _, room := range rooms {
		for client := range h.rooms[room] {
			if client.userID == exceptUserID {
				continue
			}
			if sent != nil {
				if _, ok := sent[client]; ok {
					continue
				}
				sent[client] = struct{}{}
			}
			select {
			case client.send <- event:
			default:
				// client is slow; drop event for it
			}
		}
	}
}
