package boasvindas

import (
	"context"
	"slices"
	"strings"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/permission"
)

// roleReason: por que o cargo mudou sem ninguém da moderação dar ou tirar.
const roleReason = "Resposta nas boas-vindas"

// AuditRecorder grava no registro de auditoria do servidor (audit.Recorder).
type AuditRecorder interface {
	Record(ctx context.Context, e audit.Event)
}

// SetAudit liga o registro de auditoria (no boot).
func (s *Service) SetAudit(r AuditRecorder) { s.audit = r }

// recordConfig: quem mudou as boas-vindas e o quê; salvar sem mudar não grava.
func (s *Service) recordConfig(ctx context.Context, snap *permission.Snapshot, actorID string, before, after Config, askAgain bool) {
	changes := configChanges(snap, before, after)
	if askAgain {
		changes = append(changes, audit.Change{Field: "rules_again", After: true})
	}
	if s.audit == nil || len(changes) == 0 {
		return
	}
	s.audit.Record(ctx, audit.Event{
		ServerID: snap.ServerID, ActorID: actorID, Action: audit.BoasVindasUpdate,
		TargetType: audit.TargetServer, TargetID: snap.ServerID, Changes: changes,
	})
}

// configChanges: regras, perguntas e canais vão por quantidade (e se o texto
// mudou); os cargos que as respostas dão, pelo nome.
func configChanges(snap *permission.Snapshot, before, after Config) []audit.Change {
	changes := audit.Diff(nil, "welcome_enabled", before.Enabled, after.Enabled)
	changes = audit.Diff(changes, "welcome_message", before.Message, after.Message)
	changes = audit.Diff(changes, "welcome_channels", len(before.ChannelIDs), len(after.ChannelIDs))
	changes = audit.Diff(changes, "rules", len(before.Rules), len(after.Rules))
	if !slices.Equal(before.Rules, after.Rules) {
		changes = append(changes, audit.Change{Field: "rules_text", After: true})
	}
	changes = audit.Diff(changes, "questions", len(before.Questions), len(after.Questions))
	if questionsText(before) != questionsText(after) {
		changes = append(changes, audit.Change{Field: "questions_text", After: true})
	}
	return audit.Diff(changes, "answer_roles", roleNames(snap, before), roleNames(snap, after))
}

// questionsText: tudo que a pessoa lê nas perguntas, para saber se mudou.
func questionsText(c Config) string {
	parts := []string{}
	for _, q := range c.Questions {
		parts = append(parts, q.Text)
		for _, o := range q.Options {
			parts = append(parts, o.Text)
		}
	}
	return strings.Join(parts, "\x00")
}

func roleNames(snap *permission.Snapshot, c Config) string {
	names := []string{}
	for _, id := range c.roleIDs() {
		if r, ok := snap.Roles[id]; ok {
			names = append(names, r.Name)
		}
	}
	slices.Sort(names)
	return strings.Join(names, ", ")
}

// recordRoles: os cargos que a resposta deu ou tirou. Quem age é o sistema.
func (s *Service) recordRoles(ctx context.Context, snap *permission.Snapshot, userID string, res RoleResult) {
	if s.audit == nil {
		return
	}
	event := func(action audit.Action, change audit.Change) {
		s.audit.Record(ctx, audit.Event{
			ServerID: snap.ServerID, Action: action,
			TargetType: audit.TargetMember, TargetID: userID,
			Changes: []audit.Change{change}, Reason: roleReason,
		})
	}
	for _, id := range res.Added {
		event(audit.MemberRoleAdd, audit.Change{Field: "role", After: snap.Roles[id].Name})
	}
	for _, id := range res.Removed {
		event(audit.MemberRoleRemove, audit.Change{Field: "role", Before: snap.Roles[id].Name})
	}
}
