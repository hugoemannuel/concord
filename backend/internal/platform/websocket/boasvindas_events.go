package websocket

import "gin-quickstart/backend/internal/platform/wsevent"

// Boas-vindas do servidor (ADR 0119). Os eventos só dizem que mudou: cada app relê
// a parte dele, porque o que vale depende de quem pergunta.

// PublishBoasVindasConfig: o dono mudou a apresentação.
func (h *Hub) PublishBoasVindasConfig(serverID string) {
	h.BroadcastToRoom("server:"+serverID, wsevent.Marshal("boasvindas:config", map[string]string{"server_id": serverID}))
}

// PublishBoasVindasMember: a pessoa avançou na apresentação (os outros aparelhos dela).
func (h *Hub) PublishBoasVindasMember(serverID, userID string) {
	h.SendToUser(userID, wsevent.Marshal("boasvindas:member", map[string]string{"server_id": serverID}))
}

// PublishMemberAccessChanged é o PublishPermissionsChanged de uma pessoa só: ela
// busca os canais de novo, sai das salas que não vê mais, e a call dela é
// reajustada. O resto do servidor não relê nada.
func (h *Hub) PublishMemberAccessChanged(serverID, userID string) {
	h.RevalidateServer(serverID)
	h.SendToUser(userID, wsevent.Marshal("server:permissions:invalidate", map[string]string{"server_id": serverID}))
	h.runPermissionsHook(serverID)
}
