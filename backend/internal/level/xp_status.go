package level

import (
	"gin-quickstart/backend/internal/call"
	"gin-quickstart/backend/internal/platform/wsevent"
)

func idSet(ids []string) map[string]bool {
	set := make(map[string]bool, len(ids))
	for _, id := range ids {
		set[id] = true
	}
	return set
}

// xpPauseReason diz por que um participante fora de `active` não está ganhando
// XP de voz nesta chamada.
func xpPauseReason(userID string, snap call.CallSnapshot, listeners, away, real map[string]bool) string {
	if !listeners[userID] {
		return PauseMuted
	}
	if len(snap.Listeners) < 2 || !hasRealListener(snap.Listeners, userID, real) {
		return PauseNoListeners
	}
	if away[userID] {
		return PauseAFK
	}
	return PauseMuted
}

// xpStatuses calcula o estado de ganho/pausa de XP de cada participante das
// chamadas ativas.
func xpStatuses(snaps []call.CallSnapshot, active []call.VoiceActivity, real map[string]bool) map[string]XPStatusEvent {
	earning := make(map[string]bool, len(active))
	for _, a := range active {
		earning[a.UserID] = true
	}
	statuses := make(map[string]XPStatusEvent)
	for _, snap := range snaps {
		listeners := idSet(snap.Listeners)
		away := idSet(snap.Away)
		voice := idSet(snap.Voice)
		for _, userID := range snap.Participants {
			if earning[userID] || (voice[userID] && hasRealListener(snap.Listeners, userID, real)) {
				statuses[userID] = XPStatusEvent{CallID: snap.CallID, Earning: true}
				continue
			}
			statuses[userID] = XPStatusEvent{
				CallID:  snap.CallID,
				Earning: false,
				Reason:  xpPauseReason(userID, snap, listeners, away, real),
			}
		}
	}
	return statuses
}

// publishXPStatus manda `voice:xp_status` a cada tick enquanto a pessoa está
// pausada (batimento) e uma única vez ao voltar a ganhar XP.
func (s *Service) publishXPStatus(current map[string]XPStatusEvent) {
	s.mu.Lock()
	if s.lastStatus == nil {
		s.lastStatus = make(map[string]XPStatusEvent)
	}
	toSend := make(map[string]XPStatusEvent)
	for userID, st := range current {
		prev, seen := s.lastStatus[userID]
		s.lastStatus[userID] = st
		if !st.Earning || (seen && !prev.Earning) {
			toSend[userID] = st
		}
	}
	for userID := range s.lastStatus {
		if _, ok := current[userID]; !ok {
			delete(s.lastStatus, userID)
		}
	}
	s.mu.Unlock()

	for userID, st := range toSend {
		s.publisher.SendToUser(userID, wsevent.Marshal("voice:xp_status", st))
	}
}
