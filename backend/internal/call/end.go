package call

import (
	"context"
	"errors"
	"log"
)

// Fim da chamada: tira da memória, grava no banco e avisa. Extraído do
// service.go.

// EndByUser: em DM encerra a chamada; em canal (e grupo), apenas remove quem
// pediu (a chamada só acaba quando ficar vazia, via endIfEmpty).
func (s *Service) EndByUser(ctx context.Context, callID string, userID string) error {
	s.mu.RLock()
	ac, ok := s.calls[callID]
	var isParticipant bool
	var callType string
	if ok {
		_, isParticipant = ac.participants[userID]
		callType = ac.info.Type
	}
	s.mu.RUnlock()
	if !ok {
		return ErrNotFound
	}
	if !isParticipant {
		return ErrNotAllowed
	}
	if callType == TypeChannel {
		return s.leaveCall(ctx, callID, userID)
	}
	return s.End(ctx, callID)
}

func (s *Service) End(ctx context.Context, callID string) error {
	if err := s.closeCall(callID); err != nil {
		return err
	}
	return s.announceEnd(ctx, callID)
}

// endIfEmpty encerra a chamada que esvaziou, a não ser que alguém tenha entrado
// entre a saída do último e aqui: conferir e tirar da memória é um passo só.
func (s *Service) endIfEmpty(ctx context.Context, callID string) error {
	err := s.closeCallIf(callID, func(ac *activeCall) bool { return len(ac.participants) == 0 })
	if errors.Is(err, errCallKept) || errors.Is(err, ErrNotFound) {
		return nil
	}
	return s.announceEnd(ctx, callID)
}

// announceEnd grava o fim e avisa quem ainda está na sala da chamada.
func (s *Service) announceEnd(ctx context.Context, callID string) error {

	if s.repository != nil {
		if err := s.repository.EndCall(ctx, callID); err != nil {
			log.Printf("[call] persist end %s failed: %v", callID, err)
		}
	}

	s.publisher.BroadcastToCall(callID, marshalEvent("call:ended", EndedEvent{
		CallID: callID,
	}))

	return nil
}

// closeCall tira a chamada da memória. Quem ainda transmitia sai do ar no
// servidor na hora (o selo LIVE some junto).
func (s *Service) closeCall(callID string) error {
	return s.closeCallIf(callID, func(*activeCall) bool { return true })
}

// errCallKept: closeCallIf não encerrou (a condição não valeu).
var errCallKept = errors.New("a chamada continua")

func (s *Service) closeCallIf(callID string, cond func(*activeCall) bool) error {
	s.mu.Lock()
	ac, ok := s.calls[callID]
	if !ok {
		s.mu.Unlock()
		return ErrNotFound
	}
	if !cond(ac) {
		s.mu.Unlock()
		return errCallKept
	}
	for pid := range ac.participants {
		delete(s.busy, pid)
	}
	sharers := s.screenSharers[callID]
	var serverID string
	if ac.info.ServerID != nil {
		serverID = *ac.info.ServerID
	}
	channelID := ac.info.ChannelID
	srvID := ac.info.ServerID
	knockers := pendingRequestersLocked(ac)
	invited := cancelInvitesLocked(ac)
	delete(s.calls, callID)
	delete(s.screenSharers, callID)
	endHooks := append([]func(string){}, s.onCallEnded...)
	delete(s.activities, callID)
	s.mu.Unlock()
	for _, fn := range endHooks {
		fn(callID)
	}

	for userID := range sharers {
		s.publishLive(serverID, LiveEvent{CallID: callID, ChannelID: channelID, UserID: userID, Active: false})
	}
	s.notifyCancelledInvites(callID, invited)
	s.announceChannelEnded(serverID, channelID, callID)
	// Sala esvaziou: quem esperava na porta já pode entrar (a próxima chamada
	// nasce destrancada).
	for _, uid := range knockers {
		s.publisher.SendToUser(uid, marshalEvent("call:knock_declined", KnockAnswerEvent{
			CallID: callID, ChannelID: channelID, ServerID: srvID, Reason: KnockEnded,
		}))
	}
	return nil
}
