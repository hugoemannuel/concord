package retrospectiva

import (
	"context"
	"fmt"
	"log"
	"time"
)

const (
	freezeRetry = time.Minute
	// freezeCheck: o relógio é conferido de hora em hora até a virada.
	freezeCheck = time.Hour
)

type freezeStore interface {
	Freeze(ctx context.Context) error
}

// Freezer guarda, na virada do ano, os contadores que somam desde sempre:
// sem isso as horas de janeiro entrariam no ano contado.
type Freezer struct {
	store freezeStore
	now   func() time.Time
}

func NewFreezer(store freezeStore) *Freezer { return &Freezer{store: store, now: time.Now} }

// Run espera a virada, guarda uma vez e termina.
func (f *Freezer) Run(ctx context.Context) {
	for {
		wait := f.step(ctx)
		if wait == 0 {
			return
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(wait):
		}
	}
}

// step faz o que cabe agora e diz quanto esperar; 0 = acabou.
func (f *Freezer) step(ctx context.Context) time.Duration {
	now := f.now()
	if !now.Before(showEnd) {
		return 0
	}
	if left := yearEnd.Sub(now); left > 0 {
		return min(left, freezeCheck)
	}
	if err := f.store.Freeze(ctx); err != nil {
		log.Printf("[retrospectiva] %v", err)
		return freezeRetry
	}
	return 0
}

// Freeze copia os contadores de todo mundo, uma vez só por ano.
func (r *Repository) Freeze(ctx context.Context) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO retrospectiva_contadores (year, user_id, voice_seconds, longest_session_seconds, stream_seconds, gifts_caught)
		SELECT $1, u.id, COALESCE(l.voice_seconds, 0), COALESCE(b.longest_session_seconds, 0), COALESCE(b.stream_seconds, 0), COALESCE(b.gifts_caught, 0)
		FROM users u LEFT JOIN user_levels l ON l.user_id = u.id LEFT JOIN user_badge_stats b ON b.user_id = u.id
		WHERE (l.user_id IS NOT NULL OR b.user_id IS NOT NULL)
		  AND NOT EXISTS (SELECT 1 FROM retrospectiva_contadores WHERE year = $1)
		ON CONFLICT DO NOTHING`, Year)
	if err != nil {
		return fmt.Errorf("guardar os contadores do ano: %w", err)
	}
	return nil
}
