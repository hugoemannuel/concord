package comunicado

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/admin"
)

// auditor: a auditoria do painel do time (admin_audit_log, ADR 0097).
type auditor interface {
	Record(ctx context.Context, e admin.Entry) error
}

// WithAudit liga a auditoria do painel: cada envio pedido por alguém do time
// (teste ou de verdade) vira uma linha lá, além do histórico próprio.
func (s *Service) WithAudit(a auditor) *Service {
	s.audit = a
	return s
}

// audited grava o envio do painel na auditoria, sem o texto (fica no
// histórico). O da VPS não tem autor e fica só no histórico. A falha só vai
// para o log: as DMs já saíram.
func (s *Service) audited(ctx context.Context, e Entry, envioID string, res Result) {
	if s.audit == nil || e.AuthorID == "" {
		return
	}
	action := "comunicado.enviar"
	if e.Test {
		action = "comunicado.testar"
	}
	err := s.audit.Record(ctx, admin.Entry{
		ActorID: e.AuthorID, Action: action, TargetType: "comunicado", TargetID: envioID,
		Detail: map[string]any{"todas": e.All, "destinatarios": e.Recipients, "enviados": res.Sent, "sem_receber": len(res.Failed)},
	})
	if err != nil {
		log.Printf("[comunicado] auditoria do envio %s: %v", envioID, err)
	}
}
