package joinrequest

import (
	"context"

	"gin-quickstart/backend/internal/audit"
)

// AuditRecorder grava no registro de auditoria do servidor (audit.Recorder).
type AuditRecorder interface {
	Record(ctx context.Context, e audit.Event)
}

// SetAudit liga o registro de auditoria (no boot).
func (s *Service) SetAudit(r AuditRecorder) { s.audit = r }

// record: quem aceitou ou recusou o pedido, e de quem ele era. A entrada em si
// já é registrada como audit.MemberJoin (cmd/wire_audit.go).
func (s *Service) record(ctx context.Context, action audit.Action, req *Request, actorID string) {
	if s.audit == nil {
		return
	}
	s.audit.Record(ctx, audit.Event{
		ServerID: req.ServerID, ActorID: actorID, Action: action,
		TargetType: audit.TargetMember, TargetID: req.UserID,
	})
}
