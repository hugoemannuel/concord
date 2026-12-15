package joinrequest

import (
	"context"
	"fmt"
)

// ConductCounter conta os registros de má conduta visíveis de cada pessoa
// (conduta.Service): a lista de pedidos mostra o aviso de histórico (ADR 0100).
type ConductCounter interface {
	CountVisible(ctx context.Context, userIDs []string) (map[string]int, error)
}

// SetConductCounter liga a contagem de histórico (no boot).
func (s *Service) SetConductCounter(c ConductCounter) { s.conduct = c }

// countConduct preenche ConductRecords de cada pedido. Se a contagem falha, a
// lista falha junto: sem ela, a moderação aprovaria sem ver o aviso.
func (s *Service) countConduct(ctx context.Context, list []Pending) error {
	if s.conduct == nil || len(list) == 0 {
		return nil
	}
	ids := make([]string, len(list))
	for i, p := range list {
		ids[i] = p.UserID
	}
	counts, err := s.conduct.CountVisible(ctx, ids)
	if err != nil {
		return fmt.Errorf("histórico de quem pediu: %w", err)
	}
	for i := range list {
		list[i].ConductRecords = counts[list[i].UserID]
	}
	return nil
}
