package websocket

// BroadcastToRoomsExcept entrega o evento uma vez por conexão presente em
// qualquer das salas, pulando as conexões de exceptUserID.
func (h *Hub) BroadcastToRoomsExcept(rooms []string, exceptUserID string, event []byte) {
	h.BroadcastToRoomsPick(rooms, exceptUserID, func(string) []byte { return event })
}

// BroadcastToRoomsPick é o BroadcastToRoomsExcept em que pick escolhe o evento
// de cada pessoa. Roda com o hub travado: pick não pode bloquear.
func (h *Hub) BroadcastToRoomsPick(rooms []string, exceptUserID string, pick func(userID string) []byte) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	// Uma sala só (canal) não tem como repetir conexão.
	var sent map[*Client]struct{}
	if len(rooms) > 1 {
		sent = make(map[*Client]struct{})
	}
	for _, room := range rooms {
		for client := range h.rooms[room] {
			if client.userID == exceptUserID || !firstSend(sent, client) {
				continue
			}
			client.trySend(pick(client.userID))
		}
	}
}

// firstSend marca a conexão; false se ela já recebeu. sent nil: não há repetição.
func firstSend(sent map[*Client]struct{}, client *Client) bool {
	if sent == nil {
		return true
	}
	if _, ok := sent[client]; ok {
		return false
	}
	sent[client] = struct{}{}
	return true
}
