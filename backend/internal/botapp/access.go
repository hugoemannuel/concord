package botapp

import (
	"context"
	"sync"
	"time"
)

// Access responde se o bot lê as mensagens de um servidor. É o único lugar
// dessa regra: a API (apiaccess) e os eventos (botevent) perguntam aqui.
type Access struct {
	store   accessStore
	now     func() time.Time
	mu      sync.Mutex
	entries map[accessKey]accessEntry
	forgets uint64
}

type accessStore interface {
	Reads(ctx context.Context, botID, serverID string) (bool, error)
}

type accessKey struct{ botID, serverID string }

type accessEntry struct {
	reads bool
	at    time.Time
}

// accessTTL: mudar o bot ou a instalação esquece na hora; o TTL cobre o resto.
const (
	accessTTL  = time.Minute
	maxEntries = 20000
)

func NewAccess(store accessStore) *Access {
	return &Access{store: store, now: time.Now, entries: map[accessKey]accessEntry{}}
}

// Reads: o bot pediu para ler e quem instalou aceitou. Com erro, não lê.
func (a *Access) Reads(ctx context.Context, botID, serverID string) (bool, error) {
	key := accessKey{botID, serverID}
	a.mu.Lock()
	e, ok := a.entries[key]
	forgets := a.forgets
	a.mu.Unlock()
	if ok && a.now().Sub(e.at) < accessTTL {
		return e.reads, nil
	}
	reads, err := a.store.Reads(ctx, botID, serverID)
	if err != nil {
		return false, err
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.forgets == forgets {
		if len(a.entries) >= maxEntries {
			clear(a.entries)
		}
		a.entries[key] = accessEntry{reads: reads, at: a.now()}
	}
	return reads, nil
}

// Forget esquece o que sabe do bot.
func (a *Access) Forget(botID string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.forgets++
	for key := range a.entries {
		if key.botID == botID {
			delete(a.entries, key)
		}
	}
}
