package usageobs

import (
	"context"
	"log"
	"sync"
	"time"
)

const (
	// flushEvery: de quanto em quanto tempo a conta em memória vai para o banco.
	flushEvery = time.Minute
	// flushTimeout: prazo de uma gravação (no desligamento, o único que há).
	flushTimeout = 5 * time.Second
	// pendingLimit: teto da conta em memória, se o banco ficar fora do ar.
	pendingLimit = 50_000
)

// Use: uma pessoa, um dia e uma função.
type Use struct {
	UserID  string
	Day     time.Time
	Feature string
}

type useStore interface {
	AddUses(ctx context.Context, uses map[Use]int) error
}

// Recorder junta em memória o que passa pelo servidor e grava uma vez por
// minuto: nenhum pedido espera o banco por causa da contagem.
type Recorder struct {
	store   useStore
	now     func() time.Time
	limit   int
	mu      sync.Mutex
	pending map[Use]int
}

func NewRecorder(store useStore) *Recorder {
	return &Recorder{store: store, now: time.Now, limit: pendingLimit, pending: map[Use]int{}}
}

// Count soma um uso. Função fora da lista fechada não entra.
func (r *Recorder) Count(userID, feature string) {
	if userID == "" || byKey[feature].Key == "" {
		return
	}
	r.add(Use{UserID: userID, Day: dayOf(r.now()), Feature: feature}, 1)
}

func (r *Recorder) add(u Use, times int) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if _, known := r.pending[u]; !known && len(r.pending) >= r.limit {
		return
	}
	r.pending[u] += times
}

// Run grava a cada minuto e uma última vez quando ctx acaba.
func (r *Recorder) Run(ctx context.Context) {
	ticker := time.NewTicker(flushEvery)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			r.flush(context.WithoutCancel(ctx))
			return
		case <-ticker.C:
			r.flush(ctx)
		}
	}
}

func (r *Recorder) flush(ctx context.Context) {
	uses := r.take()
	if len(uses) == 0 {
		return
	}
	ctx, cancel := context.WithTimeout(ctx, flushTimeout)
	defer cancel()
	if err := r.store.AddUses(ctx, uses); err != nil {
		log.Printf("[uso] %d contagens ficaram para a próxima: %v", len(uses), err)
		for u, times := range uses {
			r.add(u, times)
		}
	}
}

func (r *Recorder) take() map[Use]int {
	r.mu.Lock()
	defer r.mu.Unlock()
	uses := r.pending
	r.pending = map[Use]int{}
	return uses
}
