package websocket

import (
	"context"
	"log"
	"time"

	"gin-quickstart/backend/internal/user"
)

// Presença dos bots da comunidade. A conexão deles é a do gateway (botgateway),
// fora das salas do app: contam como online para quem os vê, mas não como gente
// conectada (chamada, badges, contagem do painel).

// BotConnected: abriu uma conexão do bot. A primeira o mostra online (ou no
// status que ele escolheu).
func (h *Hub) BotConnected(userID string) {
	h.mu.Lock()
	h.bots[userID]++
	first, lookup := h.bots[userID] == 1, h.statusLookup
	h.mu.Unlock()
	if !first {
		return
	}
	status := chosenStatus(lookup, userID)
	h.mu.Lock()
	h.statuses[userID] = status
	h.mu.Unlock()
	if status != user.StatusInvisible {
		h.broadcastPresence(userID, user.EffectiveStatus(status, true))
	}
}

// BotDisconnected: fechou uma conexão do bot. A última o mostra offline, menos no
// reinício do servidor, em que ele volta logo.
func (h *Hub) BotDisconnected(userID string) {
	h.mu.Lock()
	h.bots[userID]--
	last := h.bots[userID] <= 0
	visible := h.statuses[userID] != user.StatusInvisible
	if last {
		delete(h.bots, userID)
		delete(h.statuses, userID)
	}
	announce := last && visible && !h.shuttingDown
	h.mu.Unlock()
	if announce {
		h.broadcastPresence(userID, user.StatusOffline)
	}
}

// chosenStatus lê o status guardado; sem conseguir, online.
func chosenStatus(lookup StatusLookup, userID string) string {
	if lookup == nil {
		return user.StatusOnline
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	stored, err := lookup(ctx, userID)
	if err != nil {
		log.Printf("[ws] status lookup for %s: %v", userID, err)
		return user.StatusOnline
	}
	return stored
}
