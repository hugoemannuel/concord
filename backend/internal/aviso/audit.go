package aviso

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/admin"
)

const (
	auditActionSend = "aviso.enviar"
	auditActionEnd  = "aviso.encerrar"
	auditTargetAll  = "aviso"
)

// auditor: a auditoria do painel do time (admin_audit_log, ADR 0097).
type auditor interface {
	Record(ctx context.Context, e admin.Entry) error
}

// WithAudit liga a auditoria do painel: enviar e encerrar avisos viram linhas
// em admin_audit_log, além do histórico próprio.
func (s *Service) WithAudit(a auditor) *Service {
	s.audit = a
	return s
}

func auditTarget(a Announcement) (string, string) {
	if a.TargetType == TargetUser || a.TargetType == TargetServer {
		return a.TargetType, a.TargetID
	}
	return auditTargetAll, a.ID
}

// recordAudit grava a ação na auditoria do painel. A falha só vai para o log:
// o aviso já foi gravado/encerrado.
func (s *Service) recordAudit(ctx context.Context, actorID, action string, a Announcement, detail map[string]any) {
	if s.audit == nil {
		return
	}
	targetType, targetID := auditTarget(a)
	err := s.audit.Record(ctx, admin.Entry{
		ActorID:    actorID,
		Action:     action,
		TargetType: targetType,
		TargetID:   targetID,
		Detail:     detail,
	})
	if err != nil {
		log.Printf("[aviso] auditoria %s %s: %v", action, a.ID, err)
	}
}
