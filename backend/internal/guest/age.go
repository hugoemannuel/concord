package guest

import "context"

// Canal 18+ não recebe visitante (ADR 0111): quem não tem conta não tem onde
// guardar a declaração de idade.

// ageRestricted: o canal é 18+ agora. Sem conseguir ler as permissões, conta
// como 18+ (falha fechada).
func (s *Service) ageRestricted(ctx context.Context, serverID, channelID string) bool {
	snap, err := s.perms.Snapshot(ctx, serverID)
	return err != nil || snap.IsAgeRestricted(channelID)
}
