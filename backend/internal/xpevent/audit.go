package xpevent

import (
	"context"
	"log"
	"strconv"

	"gin-quickstart/backend/internal/admin"
)

const (
	auditActionSchedule = "xp_event.agendar"
	auditActionUpdate   = "xp_event.alterar"
	auditActionCancel   = "xp_event.cancelar"
	auditTargetType     = "evento_xp"
)

// auditor: a auditoria do painel do time (admin_audit_log, ADR 0097).
type auditor interface {
	Record(ctx context.Context, e admin.Entry) error
}

// WithAudit liga a auditoria do painel: cada agendamento, alteração ou
// cancelamento pedido por alguém do time vira uma linha lá.
func (s *Service) WithAudit(a auditor) *Service {
	s.audit = a
	return s
}

func (s *Service) recordAudit(ctx context.Context, actorID, action string, id int64, detail map[string]any) {
	if s.audit == nil || actorID == "" {
		return
	}
	err := s.audit.Record(ctx, admin.Entry{
		ActorID:    actorID,
		Action:     action,
		TargetType: auditTargetType,
		TargetID:   strconv.FormatInt(id, 10),
		Detail:     detail,
	})
	if err != nil {
		log.Printf("[xpevent] auditoria %s (%d): %v", action, id, err)
	}
}

func eventSnapshot(e Event) map[string]any {
	snap := map[string]any{
		"kind":      e.Kind,
		"percent":   e.Percent,
		"starts_at": e.StartsAt,
		"ends_at":   e.EndsAt,
	}
	if e.Title != "" {
		snap["title"] = e.Title
	}
	return snap
}

func (s *Service) auditScheduled(ctx context.Context, actorID string, e Event, immediate bool) {
	detail := eventSnapshot(e)
	detail["imediato"] = immediate
	s.recordAudit(ctx, actorID, auditActionSchedule, e.ID, detail)
}

func (s *Service) auditUpdated(ctx context.Context, actorID string, before, after Event) {
	s.recordAudit(ctx, actorID, auditActionUpdate, after.ID, map[string]any{
		"antes":  eventSnapshot(before),
		"depois": eventSnapshot(after),
	})
}

func (s *Service) auditCancelled(ctx context.Context, actorID string, e Event, active bool) {
	detail := eventSnapshot(e)
	detail["manual"] = e.Manual
	detail["ativo"] = active
	s.recordAudit(ctx, actorID, auditActionCancel, e.ID, detail)
}
