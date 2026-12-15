// Package apilimit: limitador local de pedidos a uma API de terceiros
// (Riot, OpenDota, FACEIT), com janelas deslizantes e o bloqueio pedido por
// um 429 (Retry-After). Quem chama traduz a espera no próprio erro de
// limite de taxa.
package apilimit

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

// MaxWait: Wait espera por vaga até isso; mais que isso devolve quanto
// falta, para quem chamou adiar (o tick dos palpites não trava).
const MaxWait = 2 * time.Second

// Limiter: janelas deslizantes (os horários dos últimos pedidos) e o
// bloqueio pedido por um 429 (Retry-After).
type Limiter struct {
	mu     sync.Mutex
	limits []Limit
	hits   [][]time.Time
	until  time.Time
	now    func() time.Time
	sleep  func(ctx context.Context, d time.Duration) error
}

// New: um limitador com estes limites (todos valem juntos).
func New(limits ...Limit) *Limiter {
	return &Limiter{limits: limits, hits: make([][]time.Time, len(limits)), now: time.Now, sleep: sleepCtx}
}

// WithClock troca o relógio e o sono (testes); nil mantém o de verdade.
func (l *Limiter) WithClock(now func() time.Time, sleep func(ctx context.Context, d time.Duration) error) *Limiter {
	l.mu.Lock()
	defer l.mu.Unlock()
	if now != nil {
		l.now = now
	}
	if sleep != nil {
		l.sleep = sleep
	}
	return l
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

// Wait reserva uma vaga, esperando até MaxWait: 0 se reservou; mais que
// isso, não reserva e devolve quanto falta. Erro só do contexto.
func (l *Limiter) Wait(ctx context.Context) (time.Duration, error) {
	for {
		d := l.reserve()
		if d == 0 {
			return 0, nil
		}
		if d > MaxWait {
			return d, nil
		}
		if err := l.sleep(ctx, d); err != nil {
			return 0, err
		}
	}
}

// reserve: 0 se registrou o pedido; senão, quanto esperar.
func (l *Limiter) reserve() time.Duration {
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

// Block: ninguém pede nada até d passar (Retry-After de um 429).
func (l *Limiter) Block(d time.Duration) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if until := l.now().Add(d); until.After(l.until) {
		l.until = until
	}
}
