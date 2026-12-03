package creditos

import (
	"context"
	"log"
	"time"
)

// Reconferência: a cada minuto, as recargas pendentes vencidas criadas nas
// últimas 2 horas são consultadas no provedor. Cobre servidor fora do ar e
// aviso perdido; depois da janela, só o aviso ou a consulta do dono. A
// recarga que ficou sem cobrança (órfã) é alcançada por 7 dias e vira
// failed na primeira conferência depois do prazo.
const (
	reconcileEvery  = time.Minute
	reconcileWindow = 2 * time.Hour
	slowWindow      = 7 * 24 * time.Hour
	reconcileBatch  = 50
)

// Run reconfere até o contexto acabar. Sem provedor, volta na hora.
func (s *Service) Run(ctx context.Context) {
	if len(s.providers) == 0 {
		return
	}
	ticker := time.NewTicker(reconcileEvery)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.reconcile(ctx)
		}
	}
}

// reconcile: uma rodada. Erros só vão para o log.
func (s *Service) reconcile(ctx context.Context) {
	due, err := s.store.DuePending(ctx, s.now(), reconcileBatch)
	if err != nil {
		log.Printf("[creditos] reconferência: %v", err)
		return
	}
	for _, t := range due {
		if s.providers[t.Provider] == nil {
			continue
		}
		if err := s.sync(ctx, t); err != nil {
			log.Printf("[creditos] reconferir recarga %s: %v", t.ID, err)
		}
	}
}
