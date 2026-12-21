package call

import (
	"context"
	"errors"
)

// Troca de chamada estilo Discord: uma pessoa tem uma conexão de voz só, então
// ligar ou atender uma DM estando em outra call tira ela da call antiga antes.

// leaveForSwitch tira userID da chamada fromCallID para ele entrar em outra.
// Sai da sala WS antes (como no move.go): o call:left/call:ended da call
// antiga não chega ao próprio cliente, que já trocou de chamada sozinho.
// A call antiga que já não existe (ocupado velho) conta como saída feita.
func (s *Service) leaveForSwitch(ctx context.Context, userID, fromCallID string) error {
	s.leaveCallRoom(userID, fromCallID)
	err := s.leaveCall(ctx, fromCallID, userID)
	if !errors.Is(err, ErrNotFound) {
		return err
	}
	s.mu.Lock()
	if _, alive := s.calls[fromCallID]; !alive && s.busy[userID] == fromCallID {
		delete(s.busy, userID)
	}
	s.mu.Unlock()
	return nil
}

// ringingForLocked (com s.mu travado): outra conversa (DM ou grupo) já está
// tocando para userID (ligar de novo na mesma conversa não conta). silentToo conta
// o toque mudo: quem foi bloqueado não pode notar diferença ao ligar em dois grupos.
func (s *Service) ringingForLocked(userID, conversationID string, silentToo bool) bool {
	for _, ac := range s.calls {
		if ac.info.Status == StatusRinging && ac.inviteeID == userID && !isDMOf(ac, conversationID) {
			return true
		}
	}
	for _, room := range s.ring.groups {
		if r := room.ringing[userID]; r != nil && (silentToo || !r.silent) && room.conversationID != conversationID {
			return true
		}
	}
	return false
}

// switchCallerForDM prepara quem liga: o chamado já tocando para outra DM é
// ErrBusy (duas chamadas tocando ao mesmo tempo, não); quem liga em outra call
// (que não é a DM desta conversa) sai dela.
func (s *Service) switchCallerForDM(ctx context.Context, initiatorID, calleeID, conversationID string) error {
	s.mu.RLock()
	if s.ringingForLocked(calleeID, conversationID, false) {
		s.mu.RUnlock()
		return ErrBusy
	}
	fromCallID := s.otherCallLocked(initiatorID, conversationID)
	s.mu.RUnlock()
	if fromCallID == "" {
		return nil
	}
	return s.leaveForSwitch(ctx, initiatorID, fromCallID)
}

// otherCallLocked: a call em que userID está, se não for a DM da conversa (vazio se livre).
func (s *Service) otherCallLocked(userID, conversationID string) string {
	callID, ok := s.busy[userID]
	if !ok {
		return ""
	}
	if ac := s.calls[callID]; ac != nil && isDMOf(ac, conversationID) {
		return ""
	}
	return callID
}

// isDMOf: a chamada é a DM da conversa.
func isDMOf(ac *activeCall, conversationID string) bool {
	return ac.info.ConversationID != nil && *ac.info.ConversationID == conversationID
}
