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

// BelongsToPlace: userID ainda pertence ao lugar da chamada, mesmo fora
// dela: no canal de voz, é membro do servidor e vê o canal; na conversa, é um
// dos dois da DM ou alguém do grupo. Vale para chamada encerrada (lida do banco quando já
// saiu da memória).
func (s *Service) BelongsToPlace(ctx context.Context, callID, userID string) bool {
	c, ok := s.callInfo(ctx, callID)
	switch {
	case !ok:
		return false
	case c.Type == TypeChannel:
		return s.seesChannel(ctx, c, userID)
	}
	return s.inConversation(ctx, c, userID)
}

// callInfo: a chamada da memória ou, se já saiu dela, do banco.
func (s *Service) callInfo(ctx context.Context, callID string) (Call, bool) {
	s.mu.RLock()
	ac, ok := s.calls[callID]
	var info Call
	if ok {
		info = *ac.info
	}
	s.mu.RUnlock()
	if ok || s.repository == nil {
		return info, ok
	}
	c, err := s.repository.FindByID(ctx, callID)
	if err != nil {
		return Call{}, false
	}
	return *c, true
}

// seesChannel: membro do servidor da chamada com ViewChannel no canal.
func (s *Service) seesChannel(ctx context.Context, c Call, userID string) bool {
	if c.ChannelID == nil || c.ServerID == nil || s.perms == nil {
		return false
	}
	snap, err := s.perms.Snapshot(ctx, *c.ServerID)
	if err != nil {
		return false
	}
	return permission.Has(snap.Channel(*c.ChannelID, userID), permission.ViewChannel)
}

// inConversation: um dos dois da DM, ou alguém do grupo.
func (s *Service) inConversation(ctx context.Context, c Call, userID string) bool {
	if c.ConversationID == nil {
		return false
	}
	conv, err := s.findConversation(ctx, *c.ConversationID)
	if err != nil {
		return false
	}
	if conv.IsGroup() {
		ok, err := s.conversationService.IsParticipant(ctx, conv.ID, userID)
		return err == nil && ok
	}
	return conv.UserAID == userID || conv.UserBID == userID
}
