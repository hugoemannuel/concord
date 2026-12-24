package botgateway

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"sync"
	"time"
)

// TicketTTL: do pedido do ticket até a conexão. Uso único, só em memória, pelo hash.
const TicketTTL = 30 * time.Second

// maxTickets em aberto por bot.
const maxTickets = 10

type ticket struct {
	botID, credentialID string
	expires             time.Time
}

type tickets struct {
	mu      sync.Mutex
	now     func() time.Time
	entries map[[32]byte]ticket
}

func newTickets() *tickets {
	return &tickets{now: time.Now, entries: map[[32]byte]ticket{}}
}

// issue cria um ticket; false = o bot já tem muitos sem usar.
func (t *tickets) issue(botID, credentialID string) (string, bool) {
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return "", false
	}
	value := base64.RawURLEncoding.EncodeToString(raw)
	t.mu.Lock()
	defer t.mu.Unlock()
	now, open := t.now(), 0
	for key, e := range t.entries {
		switch {
		case !now.Before(e.expires):
			delete(t.entries, key)
		case e.botID == botID:
			open++
		}
	}
	if open >= maxTickets {
		return "", false
	}
	t.entries[sha256.Sum256([]byte(value))] = ticket{botID: botID, credentialID: credentialID, expires: now.Add(TicketTTL)}
	return value, true
}

// redeem gasta o ticket.
func (t *tickets) redeem(value string) (ticket, bool) {
	key := sha256.Sum256([]byte(value))
	t.mu.Lock()
	defer t.mu.Unlock()
	e, ok := t.entries[key]
	delete(t.entries, key)
	return e, ok && t.now().Before(e.expires)
}
