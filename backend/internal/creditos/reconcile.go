package creditos

import (
	"context"
	"log"
	"time"
)

// Reconferência: a cada minuto, as recargas pendentes vencidas criadas nas
// últimas 2 horas são consultadas no provedor. Cobre servidor fora do ar e
// aviso perdido; depois da janela, só o aviso ou a consulta do dono. A
// cripto pode ficar esperando a rede por dias: depois das 2 h, ela segue
// sendo conferida por 7 dias, no máximo a cada 30 min (conferido_em). A
// recarga que ficou sem cobrança (órfã) entra na mesma regra e vira failed
// na primeira conferência depois do prazo.
//
// Varredura das pagas: estorno e disputa chegam pelo aviso do Stripe; se ele
// se perder, as recargas pagas (ou em disputa) dos últimos 120 dias são
// reconferidas, cada uma no máximo uma vez a cada 24 h, até 20 por rodada,
// a conferida há mais tempo primeiro. É só a rede de segurança.
//
// Acerto das parciais: a cripto que falhou por chegar menos (de antes da
// regra do proporcional, ou com o recebido ainda ilegível) é consultada de
// novo por 7 dias, no máximo a cada 30 min, até 20 por rodada: se der, entra
// o proporcional sem ninguém mexer (partial.go).
const (
	reconcileEvery  = time.Minute
	reconcileWindow = 2 * time.Hour
	slowWindow      = 7 * 24 * time.Hour
	slowEvery       = 30 * time.Minute
	reconcileBatch  = 50
	settledWindow   = 120 * 24 * time.Hour
	settledEvery    = 24 * time.Hour
	settledBatch    = 20
	partialBatch    = 20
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

// reconcile: uma rodada (as pendentes vencidas, as pagas e o acerto das
// parciais). Erros só vão para o log.
func (s *Service) reconcile(ctx context.Context) {
	s.sweep(ctx, "reconferência", s.store.DuePending, reconcileBatch)
	s.sweep(ctx, "varredura das pagas", s.store.DueSettled, settledBatch)
	s.sweep(ctx, "acerto das parciais", s.store.DuePartial, partialBatch)
}

// sweep confere as recargas que due devolve (até limit).
func (s *Service) sweep(ctx context.Context, name string, due func(context.Context, time.Time, int) ([]TopUp, error), limit int) {
	list, err := due(ctx, s.now(), limit)
	if err != nil {
		log.Printf("[creditos] %s: %v", name, err)
	}
	s.syncEach(ctx, list)
}

// syncEach confere cada recarga. A que deu erro, e a de provedor desligado,
// também fica marcada como conferida: o espaçamento vale, a API não é
// consultada a cada rodada e a fila não empaca nas mesmas recargas.
func (s *Service) syncEach(ctx context.Context, list []TopUp) {
	for _, t := range list {
		if s.providers[t.Provider] == nil {
			s.touch(ctx, t.ID)
			continue
		}
		if err := s.sync(ctx, t); err != nil {
			log.Printf("[creditos] reconferir recarga %s: %v", t.ID, err)
			s.touch(ctx, t.ID)
		}
	}
}

func (s *Service) touch(ctx context.Context, id string) {
	if err := s.store.Touch(ctx, id, s.now()); err != nil {
		log.Printf("[creditos] marcar conferência da recarga %s: %v", id, err)
	}
}
