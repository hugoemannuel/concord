package call

import (
	"context"
	"log"
	"time"
)

// Entrar e sair de uma chamada (participantes em memória, banco e avisos).
// Extraído do service.go.

// Leave tira userID da chamada, grava e avisa; o último a sair a encerra.
func (s *Service) Leave(ctx context.Context, callID string, userID string) error {
	remaining, removed, err := s.detachParticipant(callID, userID)
	if err != nil {
		return err
	}
	if !removed {
		return nil
	}
	s.persistLeave(ctx, callID, userID)
	userInfo, err := s.lookupUser(ctx, userID)
	if err != nil {
		// Conta excluída (ou banco fora): quem fica precisa tirá-la da tela do mesmo jeito.
		userInfo = UserInfo{ID: userID}
	}
	s.publisher.BroadcastToCall(callID, marshalEvent("call:left", StateEvent{CallID: callID, User: userInfo}))
	if remaining == 0 {
		return s.endIfEmpty(ctx, callID)
	}
	return nil
}

func (s *Service) persistLeave(ctx context.Context, callID, userID string) {
	if s.repository == nil {
		return
	}
	if err := s.repository.MarkParticipantLeft(ctx, callID, userID); err != nil {
		log.Printf("[call] persist leave %s failed: %v", userID, err)
	}
}

// detachParticipant tira o usuário da chamada em memória (participantes,
// ocupado, transmissão). Se ele saiu transmitindo, avisa o servidor na hora
// para o selo LIVE sumir. removed = false se ele não estava na chamada.
func (s *Service) detachParticipant(callID, userID string) (remaining int, removed bool, err error) {
	s.mu.Lock()
	ac, ok := s.calls[callID]
	if !ok {
		s.mu.Unlock()
		return 0, false, ErrNotFound
	}
	if _, ok := ac.participants[userID]; !ok {
		s.mu.Unlock()
		return len(ac.participants), false, nil
	}
	delete(ac.participants, userID)
	delete(s.busy, userID)
	wasSharing := false
	if sharers, ok := s.screenSharers[callID]; ok {
		_, wasSharing = sharers[userID]
		delete(sharers, userID)
	}
	affectedSharers := dropScreenWatcherLocked(ac, userID)
	delete(ac.screenPreviews, userID)
	clearedSharer := false
	if wasSharing {
		clearedSharer = clearSharerWatchersLocked(ac, userID)
	}
	remaining = len(ac.participants)
	var serverID string
	if ac.info.ServerID != nil {
		serverID = *ac.info.ServerID
	}
	channelID := ac.info.ChannelID
	hooks := append([]func(string, string){}, s.onParticipantLeft...)
	// Quem abriu a atividade saiu: ela acaba; quem só jogava sai da lista.
	activityChange := s.dropActivityOfLocked(callID, userID)
	targets := participantIDsLocked(ac)
	s.mu.Unlock()
	for _, fn := range hooks {
		fn(callID, userID)
	}

	if activityChange != nil {
		s.sendToAll(targets, activityChange)
	}
	s.announceChannelLeft(serverID, channelID, callID, userID)
	if wasSharing {
		s.publishLive(serverID, LiveEvent{CallID: callID, ChannelID: channelID, UserID: userID, Active: false})
	}
	for sharerID, watcherIDs := range affectedSharers {
		watchers := s.resolveWatchersInfo(context.Background(), watcherIDs)
		s.publisher.BroadcastToCall(callID, marshalEvent("call:screen_watchers", ScreenWatchersEvent{
			CallID:   callID,
			SharerID: sharerID,
			Watchers: watchers,
		}))
	}
	if clearedSharer {
		s.publisher.BroadcastToCall(callID, marshalEvent("call:screen_watchers", ScreenWatchersEvent{
			CallID:   callID,
			SharerID: userID,
			Watchers: []UserInfo{},
		}))
	}
	return remaining, true, nil
}

// entry: quem entra numa chamada e o que ele pode pular na porta.
type entry struct {
	userID string
	user   UserInfo
	// bypassLock: passa por sala trancada (moderador movendo alguém).
	bypassLock bool
	// limit: o limite de pessoas que vale para ele (0 = nenhum; ver capacity.go).
	limit int
}

// seat é a vaga ocupada por quem acabou de entrar: o que falta gravar e avisar
// depois de soltar o lock (finishJoin).
type seat struct {
	call      Call
	entry     entry
	joinedAt  time.Time
	activated bool
	// saved: ver activeCall. Quem entra junto com quem abriu espera a chamada
	// existir no banco antes de gravar a entrada nela.
	saved <-chan struct{}
}

// newEntry busca os dados de quem vai entrar (antes do lock: vai ao banco).
func (s *Service) newEntry(ctx context.Context, userID string) (entry, error) {
	user, err := s.lookupUser(ctx, userID)
	if err != nil {
		return entry{}, err
	}
	return entry{userID: userID, user: user}, nil
}

// seatLocked confere a porta e ocupa a vaga em memória. Devolve nil sem erro se
// a pessoa já estava na chamada (não há o que gravar nem avisar).
func (s *Service) seatLocked(ac *activeCall, e entry, now time.Time) (*seat, error) {
	if ac.info.Status == StatusEnded {
		return nil, ErrNotFound
	}
	if _, in := ac.participants[e.userID]; in {
		return nil, nil
	}
	if otherID, busy := s.busy[e.userID]; busy && otherID != ac.info.ID {
		return nil, ErrBusy
	}
	if err := doorLocked(ac, e, now); err != nil {
		return nil, err
	}

	ac.participants[e.userID] = &participantState{userID: e.userID, role: RoleMember, joinedAt: now}
	st := &seat{entry: e, joinedAt: now, activated: ac.info.Status != StatusActive, saved: ac.saved}
	ac.info.Status = StatusActive
	s.busy[e.userID] = ac.info.ID
	delete(ac.returning, e.userID)
	s.consumeInviteLocked(ac, e.userID)
	st.call = *ac.info
	return st, nil
}

// doorLocked: a sala deixa e entrar agora? (sob s.mu)
func doorLocked(ac *activeCall, e entry, now time.Time) error {
	if !hasRoomLocked(ac, e, now) {
		return ErrChannelFull
	}
	if !e.bypassLock && !canEnterLockedLocked(ac, e.userID, now) {
		return ErrLocked
	}
	return nil
}

// finishJoin grava a entrada e avisa a chamada e o servidor (sem s.mu: vai ao banco).
func (s *Service) finishJoin(ctx context.Context, st *seat) {
	callID, userID := st.call.ID, st.entry.userID
	if st.saved != nil {
		<-st.saved
	}
	if st.activated {
		s.markCallActive(callID)
	}
	if err := s.addParticipant(ctx, &CallParticipant{CallID: callID, UserID: userID, Role: RoleMember}); err != nil {
		log.Printf("[call] persist participant %s failed: %v", userID, err)
	}

	s.publisher.BroadcastToCall(callID, marshalEvent("call:joined", StateEvent{CallID: callID, User: st.entry.user}))
	s.announceChannelJoined(st.call, ParticipantInfo{
		UserInfo: st.entry.user,
		CallID:   callID,
		UserID:   userID,
		Role:     RoleMember,
		JoinedAt: st.joinedAt,
	})
}
