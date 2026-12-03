package call

import (
	"context"
	"sort"

	"gin-quickstart/backend/internal/permission"
)

// Consultas sobre a live e a moderação de uma chamada para quem está de
// fora (internal/palpite). Fora do service.go, como hooks.go.

// voiceModeration: qualquer uma destas no canal de voz conta como moderar a
// chamada (as mesmas das ações de moderação de voz).
const voiceModeration = permission.MuteMembers | permission.DeafenMembers | permission.MoveMembers | permission.DisconnectMembers

// IsSharing: userID está na chamada ativa e transmitindo a tela agora.
func (s *Service) IsSharing(callID, userID string) bool {
	s.mu.RLock()
	defer s.mu.RUnlock()
	ac, ok := s.calls[callID]
	if !ok || ac.info.Status != StatusActive || ac.participants[userID] == nil {
		return false
	}
	_, sharing := s.screenSharers[callID][userID]
	return sharing
}

// Sharers: quem está na chamada ativa transmitindo a tela agora, em ordem.
func (s *Service) Sharers(callID string) []string {
	s.mu.RLock()
	defer s.mu.RUnlock()
	ac, ok := s.calls[callID]
	if !ok || ac.info.Status != StatusActive {
		return nil
	}
	var out []string
	for userID := range s.screenSharers[callID] {
		if ac.participants[userID] != nil {
			out = append(out, userID)
		}
	}
	sort.Strings(out)
	return out
}

// CanModerate: userID pode moderar a chamada de canal (silenciar,
// ensurdecer, mover ou desconectar membros no canal de voz; o administrador
// tem todas). Chamada de DM não tem moderador.
func (s *Service) CanModerate(ctx context.Context, callID, userID string) bool {
	channelID, serverID, err := s.channelCall(callID)
	if err != nil || s.perms == nil {
		return false
	}
	snap, err := s.perms.Snapshot(ctx, serverID)
	if err != nil || !snap.IsMember(userID) {
		return false
	}
	return snap.Channel(channelID, userID)&voiceModeration != 0
}
