package channel

import "gin-quickstart/backend/internal/audit"

// Canal 18+ (ADR 0111). Aqui só a marca; quem barra é o permission
// (Snapshot.Channel) e quem confirma a idade é o internal/agegate.

// ageChange: o canal já nasceu 18+, para a auditoria.
func ageChange(changes []audit.Change, ch *Channel) []audit.Change {
	if !ch.AgeRestricted {
		return changes
	}
	return append(changes, audit.Change{Field: "age_restricted", After: true})
}

// publishAccessChange: marcar ou desmarcar 18+ muda quem lê o canal. O servidor
// tira das salas e da voz quem não confirmou, e o app busca os canais de novo.
func (s *Service) publishAccessChange(before, after *Channel) {
	if s.publisher != nil && before.AgeRestricted != after.AgeRestricted {
		s.publisher.PublishPermissionsChanged(after.ServerID)
	}
}
