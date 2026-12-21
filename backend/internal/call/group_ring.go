package call

import (
	"context"
	"slices"
	"time"

	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/conversation"
	"gin-quickstart/backend/internal/user"
)

// O toque da chamada em grupo: um por pessoa. Atender ou recusar para só o dela;
// sem resposta, para sozinho no limite de toque e a chamada segue com quem está.

// groupRingee é alguém que a chamada está chamando.
type groupRingee struct {
	// silent: bloqueou quem ligou. Não recebe o toque, e os outros veem
	// "Chamando" como em quem não atende (não dá para descobrir o bloqueio).
	silent bool
}

type ringTarget struct {
	userID string
	silent bool
}

// ringBatch: as pessoas chamadas de uma vez (param de tocar juntas).
type ringBatch struct {
	ringees map[string]*groupRingee
	// limited: ficou gente de fora pelo limite de toques.
	limited bool
}

// audible: quem de fato recebe o toque, em ordem.
func (b ringBatch) audible() []string {
	var out []string
	for id, r := range b.ringees {
		if !r.silent {
			out = append(out, id)
		}
	}
	slices.Sort(out)
	return out
}

// GroupRing é o grupo tocando para algumas pessoas, para quem observa de fora (push).
type GroupRing struct {
	CallID         string
	ConversationID string
	GroupName      string
	CallerID       string
	CallerName     string
	UserIDs        []string
}

// OnRing registra quem quer saber que a chamada de um grupo tocou para alguém.
func (g *Groups) OnRing(fn func(GroupRing)) { g.onRing = append(g.onRing, fn) }

// callable: do grupo (ou só de `only`), quem pode ser chamado por callerID agora:
// fora quem está em Não perturbe e quem não tem como ser avisado.
func (g *Groups) callable(ctx context.Context, conversationID, callerID string, only []string) ([]ringTarget, error) {
	members, err := g.Directory.ParticipantIDs(ctx, conversationID)
	if err != nil {
		return nil, err
	}
	var ids []string
	for _, id := range members {
		if id != callerID && (len(only) == 0 || slices.Contains(only, id)) && g.reachable(id) {
			ids = append(ids, id)
		}
	}
	if len(ids) == 0 {
		return nil, nil
	}
	blockers, err := g.BlockersOf(ctx, callerID, ids)
	if err != nil {
		return nil, err
	}
	targets := make([]ringTarget, len(ids))
	for i, id := range ids {
		targets[i] = ringTarget{userID: id, silent: slices.Contains(blockers, id)}
	}
	return targets, nil
}

func (g *Groups) reachable(userID string) bool {
	return !bot.IsBot(userID) && g.Status(userID) != user.StatusDND && g.calls.calleeReachable(userID)
}

// rings: já está tocando para o alvo. O toque mudo (de quem ele bloqueou) não
// impede o de outra pessoa do grupo, que ele precisa ouvir.
func (room *groupRoom) rings(t ringTarget) bool {
	r := room.ringing[t.userID]
	return r != nil && (t.silent || !r.silent)
}

// ringLocked começa a tocar para os alvos (sob s.mu). Fica de fora quem está na
// chamada, quem ela já está chamando, quem outra chamada está chamando e quem
// passou do limite.
func (g *Groups) ringLocked(ac *activeCall, callerID string, targets []ringTarget) ringBatch {
	s := g.calls
	room := s.ring.groups[ac.info.ID]
	batch := ringBatch{ringees: make(map[string]*groupRingee)}
	for _, t := range targets {
		if t.userID == callerID || ac.participants[t.userID] != nil || room.rings(t) ||
			s.ringingForLocked(t.userID, room.conversationID, t.silent) {
			continue
		}
		if !s.ring.allowGroup(room.conversationID, t) {
			batch.limited = true
			continue
		}
		r := &groupRingee{silent: t.silent}
		room.ringing[t.userID], batch.ringees[t.userID] = r, r
	}
	if len(batch.ringees) > 0 {
		callID := ac.info.ID
		time.AfterFunc(s.ring.duration(), func() { g.expire(callID, batch) })
	}
	return batch
}

// settleLocked: chamada que ninguém mais está para atender deixa de tocar e fica
// ativa com quem está dentro (sob s.mu). true se mudou.
func settleLocked(ac *activeCall, room *groupRoom) bool {
	if ac.info.Status != StatusRinging || len(room.ringing) > 0 {
		return false
	}
	ac.info.Status = StatusActive
	return true
}

// Ring chama de novo quem não entrou (todos, se userIDs for vazio). Só quem está
// na chamada chama. Devolve quem está sendo chamado agora.
func (g *Groups) Ring(ctx context.Context, callID, callerID string, userIDs []string) ([]string, error) {
	conversationID := g.conversationOf(callID)
	if conversationID == "" {
		return nil, ErrNotFound
	}
	if !g.calls.IsParticipant(callID, callerID) {
		return nil, ErrNotAllowed
	}
	conv, err := g.Directory.FindByID(ctx, conversationID)
	if err != nil {
		return nil, ErrNotFound
	}
	caller, err := g.calls.lookupUser(ctx, callerID)
	if err != nil {
		return nil, err
	}
	targets, err := g.callable(ctx, conversationID, callerID, userIDs)
	if err != nil {
		return nil, err
	}
	g.calls.mu.Lock()
	ac := g.calls.calls[callID]
	if ac == nil {
		g.calls.mu.Unlock()
		return nil, ErrNotFound
	}
	batch := g.ringLocked(ac, callerID, targets)
	call := *ac.info
	g.calls.mu.Unlock()
	if len(batch.ringees) == 0 && batch.limited {
		return nil, ErrRingLimit
	}
	g.announceRing(ctx, conv, call, caller, batch)
	rung := make([]string, 0, len(batch.ringees))
	for id := range batch.ringees {
		rung = append(rung, id)
	}
	slices.Sort(rung)
	return rung, nil
}

// announceRing manda o toque a quem ouve e avisa os observadores (push). Os
// convites saem com pubMu: nenhum call:group anterior a eles chega depois.
func (g *Groups) announceRing(ctx context.Context, conv *conversation.Conversation, call Call, caller UserInfo, batch ringBatch) {
	g.pubMu.Lock()
	ids := g.stillRinging(call.ID, batch)
	if len(ids) > 0 {
		event := marshalEvent("call:invite", InviteEvent{
			CallID: call.ID, Type: call.Type, Initiator: caller, ConversationID: call.ConversationID,
			ConversationName: conv.Name, ConversationIconURL: conv.IconURL,
		})
		g.calls.sendToAll(ids, event)
	}
	g.pubMu.Unlock()
	if len(ids) > 0 {
		for _, fn := range g.onRing {
			fn(GroupRing{CallID: call.ID, ConversationID: conv.ID, GroupName: conv.Name, CallerID: caller.ID, CallerName: caller.DisplayName, UserIDs: ids})
		}
	}
	g.publish(call.ID)
}

// stillRinging: de quem o lote chamou, quem ainda ouviria o toque agora. Entre
// ocupar o lugar e avisar há idas ao banco: a pessoa pode ter saído do grupo e a
// chamada, acabado; um convite depois do aviso do fim tocaria sem ninguém parar.
func (g *Groups) stillRinging(callID string, batch ringBatch) []string {
	g.calls.mu.RLock()
	defer g.calls.mu.RUnlock()
	room := g.calls.ring.groups[callID]
	if room == nil || g.calls.calls[callID] == nil {
		return nil
	}
	return slices.DeleteFunc(batch.audible(), func(id string) bool { return room.ringing[id] != batch.ringees[id] })
}

// Decline: para de tocar só para quem recusou. Já ter entrado (outro aparelho) ou
// não estar sendo chamado não é erro.
func (g *Groups) Decline(callID, userID string) error {
	if !g.Has(callID) {
		return ErrNotFound
	}
	g.stopRinging(callID, func(id string, _ *groupRingee) bool { return id == userID })
	return nil
}

// expire: acabou o tempo de toque desse chamado (um novo, depois dele, continua).
func (g *Groups) expire(callID string, batch ringBatch) {
	g.stopRinging(callID, func(id string, r *groupRingee) bool { return batch.ringees[id] == r })
}

// stopRinging para de tocar para quem casa com match e avisa o grupo se mudou.
func (g *Groups) stopRinging(callID string, match func(id string, r *groupRingee) bool) {
	s := g.calls
	s.mu.Lock()
	ac, room := s.calls[callID], s.ring.groups[callID]
	if ac == nil || room == nil {
		s.mu.Unlock()
		return
	}
	before := len(room.ringing)
	for id, r := range room.ringing {
		if match(id, r) {
			delete(room.ringing, id)
		}
	}
	changed, settled := len(room.ringing) != before, settleLocked(ac, room)
	saved := ac.saved
	s.mu.Unlock()
	if settled {
		if saved != nil {
			<-saved
		}
		s.markCallActive(callID)
	}
	if changed {
		g.publish(callID)
	}
}
