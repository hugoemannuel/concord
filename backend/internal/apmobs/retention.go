package apmobs

import (
	"context"
	"time"
)

const (
	retentionInterval = time.Hour
	retentionAge      = 14 * 24 * time.Hour
)

type retentionStore interface {
	DeleteExpired(ctx context.Context, before time.Time) error
}

// Retention limpa registros antigos das tabelas de APM de hora em hora.
type Retention struct {
	store retentionStore
	now   func() time.Time
}

// NewRetention cria o limpador de retenção de 14 dias.
func NewRetention(store retentionStore) *Retention {
	return &Retention{store: store, now: time.Now}
}

// Run executa a limpeza a cada hora até o contexto acabar.
func (r *Retention) Run(ctx context.Context) {
	runPeriodic(ctx, retentionInterval, "retencao", r.Tick)
}

// Tick executa uma limpeza única.
func (r *Retention) Tick(ctx context.Context) error {
	return r.store.DeleteExpired(ctx, r.now().Add(-retentionAge))
}
