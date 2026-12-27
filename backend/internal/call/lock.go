package call

import (
	"context"
	"errors"
	"sort"
	"time"

	"gin-quickstart/backend/internal/permission"
)

// Sala de voz trancada: quem está dentro tranca/destranca; quem chega pede
// para entrar ("bate na porta") e qualquer participante aceita ou recusa.
// Aceitar não põe ninguém na chamada pelo servidor: dá um passe curto
// (admitted) e avisa o cliente do solicitante, que entra pelo fluxo normal.

var (
	ErrLocked        = errors.New("call_locked")
	ErrKnockCooldown = errors.New("aguarde um pouco antes de pedir para entrar de novo")
	ErrNotLockable   = errors.New("só salas de voz podem ser trancadas")
)

const (
	// Quanto tempo um pedido fica aberto sem resposta.
	knockTTL = 60 * time.Second
	// Espera depois de uma recusa para pedir de novo.
	knockCooldown = 30 * time.Second
	// Validade do passe de quem foi aceito (tempo de abrir mic e entrar).
	admitTTL = 60 * time.Second
	// Quem caiu (rede/atualização do app) volta sem pedir dentro desse prazo.
	rejoinTTL = 2 * time.Minute
)

const (
	KnockAccepted  = "accepted"
	KnockDeclined  = "declined"
	KnockCancelled = "cancelled"
	KnockExpired   = "expired"
	KnockUnlocked  = "unlocked"
	KnockEnded     = "ended"
)

type joinRequest struct {
	user        UserInfo
	requestedAt time.Time
	timer       *time.Timer
}

// LockEvent: sala trancada/destrancada. Vai para a chamada e para o servidor
// (cadeado na lista de canais de voz).
type LockEvent struct {
	CallID    string   `json:"call_id"`
	ChannelID *string  `json:"channel_id,omitempty"`
	Locked    bool     `json:"locked"`
	By        UserInfo `json:"by"`
}

// KnockEvent: alguém pediu para entrar (vai para quem está na chamada).
type KnockEvent struct {
	CallID      string    `json:"call_id"`
	ChannelID   *string   `json:"channel_id,omitempty"`
	User        UserInfo  `json:"user"`
	RequestedAt time.Time `json:"requested_at"`
}

// KnockResolvedEvent: o pedido saiu da fila (fecha o card de todo mundo).
type KnockResolvedEvent struct {
	CallID   string    `json:"call_id"`
	UserID   string    `json:"user_id"`
	Accepted bool      `json:"accepted"`
	Reason   string    `json:"reason"`
	By       *UserInfo `json:"by,omitempty"`
}

// KnockAnswerEvent: resposta para quem pediu (call:knock_accepted/declined).
type KnockAnswerEvent struct {
	CallID    string    `json:"call_id"`
	ChannelID *string   `json:"channel_id,omitempty"`
	ServerID  *string   `json:"server_id,omitempty"`
	Reason    string    `json:"reason"`
	By        *UserInfo `json:"by,omitempty"`
}

type LockPayload struct {
	CallID string `json:"call_id"`
	Locked bool   `json:"locked"`
}

type KnockRespondPayload struct {
	CallID string `json:"call_id"`
	UserID string `json:"user_id"`
	Accept bool   `json:"accept"`
}

// knockAnswer guarda uma resposta a enviar depois de soltar o mutex.
type knockAnswer struct {
	userID   string
	accepted bool
	reason   string
}

// canEnterLockedLocked diz se userID pode entrar agora em ac (sob s.mu).
// Consome o passe de quem foi aceito.
func canEnterLockedLocked(ac *activeCall, userID string, now time.Time) bool {
	if !ac.info.Locked {
		return true
	}
	if _, ok := ac.participants[userID]; ok {
		return true
	}
	if until, ok := ac.admitted[userID]; ok {
		delete(ac.admitted, userID)
		return now.Before(until)
	}
	return false
}

func admitLocked(ac *activeCall, userID string, until time.Time) {
	if ac.admitted == nil {
		ac.admitted = make(map[string]time.Time)
	}
	ac.admitted[userID] = until
}

// takeRequestLocked tira o pedido da fila e para o timer de expiração.
func takeRequestLocked(ac *activeCall, userID string) (*joinRequest, bool) {
	req, ok := ac.joinRequests[userID]
	if !ok {
		return nil, false
	}
	delete(ac.joinRequests, userID)
	if req.timer != nil {
		req.timer.Stop()
	}
	return req, true
}

// canLockChannel diz se userID tem LOCK_VOICE_CHANNEL no canal de voz.
// Sem fonte de permissões configurada (testes isolados), mantém liberado.
// Visitantes seguem o @everyone do canal (guestCanLock).
func (s *Service) canLockChannel(ctx context.Context, serverID, channelID, userID string) bool {
	if s.perms == nil {
		return true
	}
	perms, err := s.perms.ChannelPerms(ctx, channelID, userID)
	if err != nil {
		return s.guestCanLock(ctx, serverID, channelID, userID)
	}
	return permission.Has(perms, permission.LockVoiceChannel)
}

// CanLockRoom diz se userID pode trancar/destrancar e responder pedidos na chamada.
func (s *Service) CanLockRoom(ctx context.Context, callID, userID string) bool {
	channelID, serverID, err := s.channelScope(callID)
	if err != nil {
		return false
	}
	return s.canLockChannel(ctx, serverID, channelID, userID)
}

// lockParticipantScope valida chamada ativa de canal e participação de userID (sem lock retido).
func (s *Service) lockParticipantScope(callID, userID string, checkLockable bool) (channelID, serverID string, err error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	ac, ok := s.calls[callID]
	if !ok || ac.info.Status == StatusEnded {
		return "", "", ErrNotFound
	}
	if checkLockable && ac.info.Type != TypeChannel {
		return "", "", ErrNotLockable
	}
	if _, ok := ac.participants[userID]; !ok {
		return "", "", ErrNotAllowed
	}
	return deref(ac.info.ChannelID), deref(ac.info.ServerID), nil
}

// SetLocked tranca/destranca a sala. Só participantes de chamadas de canal com
// LOCK_VOICE_CHANNEL. Destrancar aceita todos os pedidos pendentes.
func (s *Service) SetLocked(ctx context.Context, callID, userID string, locked bool) error {
	chID, srvID, err := s.lockParticipantScope(callID, userID, true)
	if err != nil {
		return err
	}
	if !s.canLockChannel(ctx, srvID, chID, userID) {
		return ErrMissingPermission
	}
	by, err := s.lookupUser(ctx, userID)
	if err != nil {
		return err
	}

	s.mu.Lock()
	ac, ok := s.calls[callID]
	if !ok || ac.info.Status == StatusEnded {
		s.mu.Unlock()
		return ErrNotFound
	}
	if ac.info.Type != TypeChannel {
		s.mu.Unlock()
		return ErrNotLockable
	}
	if _, ok := ac.participants[userID]; !ok {
		s.mu.Unlock()
		return ErrNotAllowed
	}
	if ac.info.Locked == locked {
		s.mu.Unlock()
		return nil
	}
	ac.info.Locked = locked
	answers := []knockAnswer{}
	if !locked {
		now := time.Now()
		for uid := range ac.joinRequests {
			takeRequestLocked(ac, uid)
			admitLocked(ac, uid, now.Add(admitTTL))
			answers = append(answers, knockAnswer{userID: uid, accepted: true, reason: KnockUnlocked})
		}
	}
	channelID, serverID := ac.info.ChannelID, ac.info.ServerID
	s.mu.Unlock()

	event := marshalEvent("call:lock", LockEvent{CallID: callID, ChannelID: channelID, Locked: locked, By: by})
	s.publisher.BroadcastToCall(callID, event)
	if serverID != nil {
		s.broadcastServer(*serverID, channelID, event)
	}
	s.sendKnockAnswers(callID, channelID, serverID, &by, answers)
	return nil
}

// RespondJoinRequest: um participante com LOCK_VOICE_CHANNEL aceita/recusa.
// O primeiro a responder vence; respostas atrasadas são ignoradas.
func (s *Service) RespondJoinRequest(ctx context.Context, callID, responderID, targetID string, accept bool) error {
	chID, srvID, err := s.lockParticipantScope(callID, responderID, false)
	if err != nil {
		return err
	}
	if !s.canLockChannel(ctx, srvID, chID, responderID) {
		return ErrMissingPermission
	}
	by, err := s.lookupUser(ctx, responderID)
	if err != nil {
		return err
	}

	if accept && s.IsParticipant(callID, responderID) {
		// Cheia, o pedido fica na fila: dá para aceitar quando abrir vaga.
		if err := s.requireRoom(ctx, callID, targetID); err != nil {
			s.resendKnock(callID, responderID, targetID)
			return err
		}
	}

	now := time.Now()
	s.mu.Lock()
	ac, ok := s.calls[callID]
	if !ok || ac.info.Status == StatusEnded {
		s.mu.Unlock()
		return ErrNotFound
	}
	if _, ok := ac.participants[responderID]; !ok {
		s.mu.Unlock()
		return ErrNotAllowed
	}
	if _, ok := takeRequestLocked(ac, targetID); !ok {
		s.mu.Unlock()
		return nil
	}
	reason := KnockDeclined
	if accept {
		reason = KnockAccepted
		admitLocked(ac, targetID, now.Add(admitTTL))
	} else {
		if ac.declinedAt == nil {
			ac.declinedAt = make(map[string]time.Time)
		}
		ac.declinedAt[targetID] = now
	}
	channelID, serverID := ac.info.ChannelID, ac.info.ServerID
	s.mu.Unlock()

	s.sendKnockAnswers(callID, channelID, serverID, &by, []knockAnswer{{userID: targetID, accepted: accept, reason: reason}})
	return nil
}

// sendKnockAnswers fecha os pedidos para quem está na chamada e responde a
// cada solicitante.
func (s *Service) sendKnockAnswers(callID string, channelID, serverID *string, by *UserInfo, answers []knockAnswer) {
	for _, a := range answers {
		s.publisher.BroadcastToCall(callID, marshalEvent("call:knock_resolved", KnockResolvedEvent{
			CallID: callID, UserID: a.userID, Accepted: a.accepted, Reason: a.reason, By: by,
		}))
		typ := "call:knock_declined"
		if a.accepted {
			typ = "call:knock_accepted"
		}
		s.publisher.SendToUser(a.userID, marshalEvent(typ, KnockAnswerEvent{
			CallID: callID, ChannelID: channelID, ServerID: serverID, Reason: a.reason, By: by,
		}))
	}
}

// pendingRequesters esvazia a fila (chamada acabando) e diz quem avisar.
func pendingRequestersLocked(ac *activeCall) []string {
	ids := make([]string, 0, len(ac.joinRequests))
	for uid := range ac.joinRequests {
		takeRequestLocked(ac, uid)
		ids = append(ids, uid)
	}
	return ids
}

// joinRequestsOf lista os pedidos abertos (para o estado da chamada).
func (s *Service) joinRequestsOf(callID string) []UserInfo {
	s.mu.RLock()
	defer s.mu.RUnlock()
	ac, ok := s.calls[callID]
	if !ok || len(ac.joinRequests) == 0 {
		return nil
	}
	reqs := make([]*joinRequest, 0, len(ac.joinRequests))
	for _, r := range ac.joinRequests {
		reqs = append(reqs, r)
	}
	sort.Slice(reqs, func(i, j int) bool { return reqs[i].requestedAt.Before(reqs[j].requestedAt) })
	out := make([]UserInfo, 0, len(reqs))
	for _, r := range reqs {
		out = append(out, r.user)
	}
	return out
}

// cancelKnocksBy tira os pedidos de userID de todas as salas (ficou offline).
func (s *Service) cancelKnocksBy(userID string) {
	s.mu.RLock()
	callIDs := []string{}
	for id, ac := range s.calls {
		if _, ok := ac.joinRequests[userID]; ok {
			callIDs = append(callIDs, id)
		}
	}
	s.mu.RUnlock()
	for _, id := range callIDs {
		_ = s.CancelJoinRequest(id, userID)
	}
}

// sendKnockError avisa um erro de tranca/pedido sem derrubar a chamada de
// quem recebe (call:error encerra a chamada no cliente).
func (s *Service) sendKnockError(userID, callID string, err error) {
	message := err.Error()
	switch {
	case errors.Is(err, ErrMissingPermission):
		message = ErrMissingPermission.Error()
	case errors.Is(err, ErrNotAllowed):
		message = "só quem está na sala pode fazer isso"
	case errors.Is(err, ErrNotFound):
		message = "a chamada não existe mais"
	case errors.Is(err, ErrNotMember):
		message = "você não é membro deste servidor"
	}
	s.publisher.SendToUser(userID, marshalEvent("call:knock_error", ErrorEvent{
		CallID:  callID,
		Message: message,
	}))
}
