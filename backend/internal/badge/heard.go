package badge

import (
	"context"
	"log"
	"time"
)

// Barulhento e DJ: o som ou a música só conta se alguém além de quem tocou
// ouviu e esse alguém é conta real (anti-farm, 20/12/2026: um visitante pelo
// link de visita, sem conta, bastava para tocar 5.000 sons em 42 min).

// heardTimeout: a consulta não pode segurar quem disparou a contagem.
const heardTimeout = 2 * time.Second

// CountHeard é o Count do som e da música: hearers são quem estava ouvindo
// (pode incluir quem tocou). Sem o filtro de contas reais ligado
// (WithRealAccounts), conta com qualquer outro ouvinte. Banco fora: não conta.
func (s *Service) CountHeard(ctx context.Context, userID, category string, hearers []string) {
	others := othersThan(hearers, userID)
	if len(others) == 0 {
		return
	}
	if s.real != nil && !s.anyReal(ctx, others) {
		return
	}
	s.Count(ctx, userID, category, 1)
}

// anyReal consulta o banco (não o cache do tick: é chamado de outras
// goroutines) e diz se alguém de ids é conta real.
func (s *Service) anyReal(ctx context.Context, ids []string) bool {
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), heardTimeout)
	defer cancel()
	real, err := s.real.src.RealAccounts(ctx, ids)
	if err != nil {
		log.Printf("[badge] conferir ouvintes: %v", err)
		return false
	}
	for _, id := range ids {
		if real[id] {
			return true
		}
	}
	return false
}

func othersThan(ids []string, userID string) []string {
	var out []string
	for _, id := range ids {
		if id != userID {
			out = append(out, id)
		}
	}
	return out
}
