package salinhasemjogo

import (
	"context"
	"log"
	"time"
)

// Sweep encerra as partidas cujo acesso já acabou (starts_at + 3h). Os acessos
// de visitante acabam sozinhos no varredor do guest (mesmo prazo).
func (s *Service) Sweep(ctx context.Context) {
	if n, err := s.store.EndDue(ctx, s.now()); err != nil {
		log.Printf("[salinhas] encerrar partidas: %v", err)
	} else if n > 0 {
		log.Printf("[salinhas] %d partida(s) encerrada(s)", n)
	}
}

// RunSweeper roda o Sweep a cada intervalo até ctx acabar.
func (s *Service) RunSweeper(ctx context.Context, every time.Duration) {
	ticker := time.NewTicker(every)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.Sweep(ctx)
		}
	}
}
