package call

import (
	"context"
	"time"
)

// Pedir para entrar numa sala trancada ("bater na porta"): registrar, expirar
// e cancelar o pedido. Quem responde e o passe de entrada ficam no lock.go.

// RequestJoin registra o pedido de userID para entrar na sala trancada.
func (s *Service) RequestJoin(ctx context.Context, callID, userID string) error {
	if err := s.canKnock(ctx, callID, userID); err != nil {
		return err
	}
	user, err := s.lookupUser(ctx, userID)
	if err != nil {
		return err
	}

	s.mu.Lock()
	ac, ok := s.calls[callID]
	if !ok || ac.info.Status == StatusEnded {
		s.mu.Unlock()
		return ErrNotFound
	}
	announce, err := s.knockLocked(ctx, ac, user, userID, time.Now())
	s.mu.Unlock()
	if err == nil {
		announce()
	}
	return err
}

// canKnock: a chamada é de canal, a pessoa é do servidor, confirmou
// a idade (canal 18+) e a sala tem vaga.
func (s *Service) canKnock(ctx context.Context, callID, userID string) error {
	channelID, serverID, err := s.channelScope(callID)
	if err != nil {
		return err
	}
	if s.serverService != nil {
		if isMember, err := s.serverService.IsMember(ctx, serverID, userID); err != nil || !isMember {
			return ErrNotMember
		}
	}
	if err := s.requireAge(ctx, channelID, userID); err != nil {
		return err
	}
	if s.perms != nil {
		if err := s.requireConnect(ctx, channelID, userID); err != nil {
			return err
		}
	}
	return s.requireRoom(ctx, callID, userID)
}

// channelScope: o canal e o servidor da chamada de canal em andamento.
func (s *Service) channelScope(callID string) (channelID, serverID string, err error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	ac, ok := s.calls[callID]
	if !ok || ac.info.Status == StatusEnded || ac.info.Type != TypeChannel {
		return "", "", ErrNotFound
	}
	return deref(ac.info.ChannelID), deref(ac.info.ServerID), nil
}

func deref(p *string) string {
	if p == nil {
		return ""
	}
	return *p
}

// knockLocked põe o pedido na fila (sob s.mu) e devolve o aviso a mandar
// depois de soltar o lock.
func (s *Service) knockLocked(ctx context.Context, ac *activeCall, user UserInfo, userID string, now time.Time) (announce func(), err error) {
	callID, channelID, serverID := ac.info.ID, ac.info.ChannelID, ac.info.ServerID
	if _, in := ac.participants[userID]; in {
		return func() {}, nil
	}
	if !ac.info.Locked {
		// Destrancou enquanto ele clicava: pode entrar direto.
		admitLocked(ac, userID, now.Add(admitTTL))
		return func() {
			s.sendKnockAnswers(callID, channelID, serverID, nil, []knockAnswer{{userID: userID, accepted: true, reason: KnockUnlocked}})
		}, nil
	}
	if last, ok := ac.declinedAt[userID]; ok && now.Sub(last) < knockCooldown {
		return nil, ErrKnockCooldown
	}
	req := s.queueKnockLocked(ac, user, userID, now)
	event := KnockEvent{CallID: callID, ChannelID: channelID, User: req.user, RequestedAt: req.requestedAt}
	targets := participantIDsLocked(ac)
	return func() { s.deliverKnock(ctx, callID, deref(serverID), deref(channelID), targets, event) }, nil
}

// deliverKnock entrega o pedido apenas aos participantes que podem trancar/responder
// no canal (quando há fonte de permissões); sem ela, avisa a call inteira.
func (s *Service) deliverKnock(ctx context.Context, callID, serverID, channelID string, targets []string, event KnockEvent) {
	raw := marshalEvent("call:knock", event)
	if s.perms == nil {
		s.publisher.BroadcastToCall(callID, raw)
		return
	}
	for _, uid := range targets {
		if s.canLockChannel(ctx, serverID, channelID, uid) {
			s.publisher.SendToUser(uid, raw)
		}
	}
}

// queueKnockLocked: o pedido na fila. Repetido (ex.: reconectou), é o mesmo.
func (s *Service) queueKnockLocked(ac *activeCall, user UserInfo, userID string, now time.Time) *joinRequest {
	if existing, ok := ac.joinRequests[userID]; ok {
		return existing
	}
	if ac.joinRequests == nil {
		ac.joinRequests = make(map[string]*joinRequest)
	}
	callID := ac.info.ID
	req := &joinRequest{user: user, requestedAt: now}
	req.timer = time.AfterFunc(knockTTL, func() { s.expireRequest(callID, userID, req) })
	ac.joinRequests[userID] = req
	return req
}

// resendKnock devolve o pedido à tela de quem tentou aceitar com a sala cheia: o
// app tira o cartão antes de o servidor responder.
func (s *Service) resendKnock(callID, responderID, userID string) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	ac, ok := s.calls[callID]
	if !ok || ac.joinRequests[userID] == nil {
		return
	}
	req := ac.joinRequests[userID]
	s.publisher.SendToUser(responderID, marshalEvent("call:knock", KnockEvent{
		CallID: callID, ChannelID: ac.info.ChannelID, User: req.user, RequestedAt: req.requestedAt,
	}))
}

func (s *Service) expireRequest(callID, userID string, req *joinRequest) {
	s.mu.Lock()
	ac, ok := s.calls[callID]
	if !ok || ac.joinRequests[userID] != req {
		s.mu.Unlock()
		return
	}
	delete(ac.joinRequests, userID)
	channelID, serverID := ac.info.ChannelID, ac.info.ServerID
	s.mu.Unlock()
	s.sendKnockAnswers(callID, channelID, serverID, nil, []knockAnswer{{userID: userID, reason: KnockExpired}})
}

// CancelJoinRequest: o solicitante desistiu.
func (s *Service) CancelJoinRequest(callID, userID string) error {
	s.mu.Lock()
	ac, ok := s.calls[callID]
	if !ok {
		s.mu.Unlock()
		return nil
	}
	_, had := takeRequestLocked(ac, userID)
	s.mu.Unlock()
	if had {
		s.publisher.BroadcastToCall(callID, marshalEvent("call:knock_resolved", KnockResolvedEvent{
			CallID: callID, UserID: userID, Reason: KnockCancelled,
		}))
	}
	return nil
}
