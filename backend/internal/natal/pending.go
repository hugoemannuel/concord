package natal

import (
	"sync"
	"time"
)

// sweepEvery: de quanto em quanto tempo, no máximo, as entradas vencidas saem.
const sweepEvery = time.Minute

// entry: a última leva de uma conta.
type entry struct {
	at time.Time
	// gifts: id → raridade dos presentes ainda não pegos.
	gifts map[string]string
}

// pending guarda, em memória, a última leva de cada conta (um backend só;
// reiniciar perde no máximo uma leva).
type pending struct {
	mu        sync.Mutex
	byUser    map[string]*entry
	lastSweep time.Time
}

func newPending() *pending { return &pending{byUser: make(map[string]*entry)} }

// start sorteia a leva nova de userID (descartando os pendentes da anterior),
// ou recusa com TooSoonError antes de minInterval desde a última.
func (p *pending) start(userID string, now time.Time, drawLeva func() Leva) (Leva, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.sweep(now)
	if e, ok := p.byUser[userID]; ok {
		if wait := minInterval - now.Sub(e.at); wait > 0 {
			return Leva{}, &TooSoonError{RetryIn: ceilSeconds(wait)}
		}
	}
	leva := drawLeva()
	gifts := make(map[string]string, len(leva.Gifts))
	for _, g := range leva.Gifts {
		gifts[g.ID] = g.Kind
	}
	p.byUser[userID] = &entry{at: now, gifts: gifts}
	return leva, nil
}

// take tira o presente id da leva de userID e devolve a raridade; false se
// ele não existe, já foi pego ou passou de giftTTL.
func (p *pending) take(userID, id string, now time.Time) (string, bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	e, ok := p.byUser[userID]
	if !ok || now.Sub(e.at) > giftTTL {
		return "", false
	}
	kind, ok := e.gifts[id]
	delete(e.gifts, id)
	return kind, ok
}

// sweep tira quem já pode pedir outra leva: os presentes dela venceram antes
// (giftTTL < minInterval) e a entrada só servia para o intervalo.
func (p *pending) sweep(now time.Time) {
	if now.Sub(p.lastSweep) < sweepEvery {
		return
	}
	p.lastSweep = now
	for id, e := range p.byUser {
		if now.Sub(e.at) >= minInterval {
			delete(p.byUser, id)
		}
	}
}

// ceilSeconds: a espera em segundos inteiros, para cima.
func ceilSeconds(d time.Duration) int {
	return int((d + time.Second - 1) / time.Second)
}
