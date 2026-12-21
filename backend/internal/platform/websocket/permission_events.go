package websocket

import "gin-quickstart/backend/internal/platform/wsevent"

// Mudança de permissões num servidor: quem perdeu acesso sai das salas, os apps
// buscam os canais de novo e as chamadas são reajustadas.

// SetPermissionsChangedHook registra o que mais fazer quando as permissões de
// um servidor mudam (ex.: reaplicar nas chamadas de voz). Roda em goroutine.
func (h *Hub) SetPermissionsChangedHook(fn func(serverID string)) {
	h.mu.Lock()
	h.onPermsChanged = fn
	h.mu.Unlock()
}

// PublishPermissionsChanged: cargos, cargos de membros ou sobrescritas de
// canal mudaram. O app busca os canais de novo; quem perdeu acesso sai das
// salas; as chamadas de voz são reajustadas (hook).
func (h *Hub) PublishPermissionsChanged(serverID string) {
	h.RevalidateServer(serverID)
	h.BroadcastToRoom("server:"+serverID, wsevent.Marshal("server:permissions:invalidate", map[string]string{
		"server_id": serverID,
	}))
	h.runPermissionsHook(serverID)
}

// runPermissionsHook reajusta as chamadas de voz do servidor, sem segurar quem chamou.
func (h *Hub) runPermissionsHook(serverID string) {
	h.mu.RLock()
	hook := h.onPermsChanged
	h.mu.RUnlock()
	if hook != nil {
		go hook(serverID)
	}
}
