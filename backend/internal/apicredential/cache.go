package apicredential

import (
	"sync"
	"time"
)

// CacheTTL: quanto a credencial fica em cache. Trocar, revogar, suspender e
// excluir esquecem na hora (Forget); o TTL limita o que mudar por fora e dita
// de quanto em quanto tempo o último uso é gravado.
const CacheTTL = time.Minute

// maxCached: acima disso, as vencidas saem antes de gravar; ainda cheio, zera.
const maxCached = 10000

type cachedCredential struct {
	cred Credential
	at   time.Time
}

type cache struct {
	mu      sync.Mutex
	entries map[string]cachedCredential
	// forgets conta os Forget: leitura começada antes de um deles não entra.
	forgets uint64
}

func newCache() *cache { return &cache{entries: map[string]cachedCredential{}} }

func (c *cache) get(key string, now time.Time) (Credential, bool, uint64) {
	c.mu.Lock()
	defer c.mu.Unlock()
	e, ok := c.entries[key]
	fresh := ok && now.Sub(e.at) < CacheTTL && !e.cred.expired(now)
	return e.cred, fresh, c.forgets
}

func (c *cache) put(key string, cred Credential, now time.Time, forgets uint64) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.forgets != forgets {
		return
	}
	if len(c.entries) >= maxCached {
		c.makeRoomLocked(now)
	}
	c.entries[key] = cachedCredential{cred: cred, at: now}
}

func (c *cache) makeRoomLocked(now time.Time) {
	for k, e := range c.entries {
		if now.Sub(e.at) >= CacheTTL {
			delete(c.entries, k)
		}
	}
	if len(c.entries) >= maxCached {
		clear(c.entries)
	}
}

// forgetUser tira todas as credenciais da conta.
func (c *cache) forgetUser(userID string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.forgets++
	for k, e := range c.entries {
		if e.cred.UserID == userID {
			delete(c.entries, k)
		}
	}
}
