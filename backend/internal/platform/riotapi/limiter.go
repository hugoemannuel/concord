package riotapi

import (
	"context"
	"sync"
	"time"
)

// Limit: no máximo N pedidos a cada Per.
type Limit struct {
	N   int
	Per time.Duration
}

// DevLimits: os limites de uma chave pessoal ou de desenvolvimento.
var DevLimits = []Limit{{N: 20, Per: time.Second}, {N: 100, Per: 2 * time.Minute}}

// maxWait: o cliente espera por vaga até isso; mais que isso devolve
// RateLimitError para quem chamou adiar (o tick não trava).
const maxWait = 2 * time.Second

// limiter: janelas deslizantes (os horários dos últimos pedidos) e o
// bloqueio pedido por um 429 (Retry-After).
type limiter struct {
	mu     sync.Mutex
	limits []Limit
	hits   [][]time.Time
	until  time.Time
	now    func() time.Time
	sleep  func(ctx context.Context, d time.Duration) error
}

func newLimiter(limits []Limit) *limiter {
	return &limiter{limits: limits, hits: make([][]time.Time, len(limits)), now: time.Now, sleep: sleepCtx}
}

func sleepCtx(ctx context.Context, d time.Duration) error {
	t := time.NewTimer(d)
	defer t.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-t.C:
		return nil
	}
}

// wait reserva uma vaga, esperando até maxWait; mais que isso é
// RateLimitError com quanto falta.
func (l *limiter) wait(ctx context.Context) error {
	for {
		d := l.reserve()
		if d == 0 {
			return nil
		}
		if d > maxWait {
			return &RateLimitError{RetryAfter: d}
		}
		if err := l.sleep(ctx, d); err != nil {
			return err
		}
	}
}

// reserve: 0 se registrou o pedido; senão, quanto esperar.
func (l *limiter) reserve() time.Duration {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := l.now()
	wait := l.until.Sub(now)
	for i, lim := range l.limits {
		l.hits[i] = pruned(l.hits[i], now.Add(-lim.Per))
		if len(l.hits[i]) >= lim.N {
			wait = max(wait, l.hits[i][0].Add(lim.Per).Sub(now))
		}
	}
	if wait > 0 {
		return wait
	}
	for i := range l.limits {
		l.hits[i] = append(l.hits[i], now)
	}
	return 0
}

// pruned tira os horários anteriores a since.
func pruned(hits []time.Time, since time.Time) []time.Time {
	n := 0
	for n < len(hits) && !hits[n].After(since) {
		n++
	}
	return hits[n:]
}

// block: ninguém pede nada até d passar (Retry-After de um 429).
func (l *limiter) block(d time.Duration) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if until := l.now().Add(d); until.After(l.until) {
		l.until = until
	}
}
