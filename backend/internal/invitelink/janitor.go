package invitelink

import (
	"context"
	"log"
	"time"
)

const janitorEvery = time.Hour

// Run apaga, de hora em hora, os convites vencidos ou esgotados há mais de
// StaleGrace, até o contexto acabar.
func (s *Service) Run(ctx context.Context) {
	ticker := time.NewTicker(janitorEvery)
	defer ticker.Stop()
	for {
		s.sweep(ctx)
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

func (s *Service) sweep(ctx context.Context) {
	if _, err := s.repo.DeleteStale(ctx, s.now().Add(-StaleGrace)); err != nil && ctx.Err() == nil {
		log.Printf("[convites] faxina dos vencidos: %v", err)
	}
}
