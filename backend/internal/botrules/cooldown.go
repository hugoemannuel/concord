package botrules

import (
	"sync"
	"time"
)

// maxCooldowns: além disso, as esperas mais perto de acabar saem.
const maxCooldowns = 20_000

// cooldowns é a espera entre um uso e outro de cada regra, em memória: reiniciar
// o servidor a zera.
type cooldowns struct {
	mu    sync.Mutex
	until map[string]time.Time
}

func newCooldowns() *cooldowns { return &cooldowns{until: map[string]time.Time{}} }

// take marca o uso e devolve 0, ou quanto falta para poder usar.
func (c *cooldowns) take(key string, wait time.Duration, now time.Time) time.Duration {
	if wait <= 0 {
		return 0
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if left := c.until[key].Sub(now); left > 0 {
		return left
	}
	if len(c.until) >= maxCooldowns {
		c.prune(now)
	}
	c.until[key] = now.Add(wait)
	return 0
}

// prune tira as que acabaram; se todas valem, recomeça.
func (c *cooldowns) prune(now time.Time) {
	for key, until := range c.until {
		if !until.After(now) {
			delete(c.until, key)
		}
	}
	if len(c.until) >= maxCooldowns {
		clear(c.until)
	}
}
