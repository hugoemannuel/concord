package call

import (
	"context"
	"log"
)

// Quem entra e sai do grupo com a chamada em andamento, e a conta excluída.

// MembersChanged: gancho das conversas. Quem saiu ou foi removido cai da chamada
// na hora; quem entrou passa a ver a chamada e pode entrar nela.
func (g *Groups) MembersChanged(ctx context.Context, conversationID string, removed []string) {
	callID := g.callOf(conversationID)
	if !g.Has(callID) {
		return
	}
	// A pessoa já saiu do grupo: o pedido dela ter caído não a mantém na chamada.
	ctx = context.WithoutCancel(ctx)
	for _, userID := range removed {
		g.stopRinging(callID, func(id string, _ *groupRingee) bool { return id == userID })
		if g.calls.IsParticipant(callID, userID) {
			g.expel(ctx, callID, userID)
		}
		// Com pubMu: depois de um convite que já ia saindo, não antes.
		g.pubMu.Lock()
		g.calls.publisher.SendToUser(userID, endedState(conversationID, callID))
		g.pubMu.Unlock()
	}
	g.publish(callID)
}

// AccountDeleted tira a conta excluída de qualquer chamada: a sala de mídia
// seguiria aberta sem ela existir.
func (g *Groups) AccountDeleted(ctx context.Context, userID string) {
	g.calls.mu.RLock()
	callID := g.calls.busy[userID]
	var ringing []string
	for id, room := range g.calls.ring.groups {
		if room.ringing[userID] != nil {
			ringing = append(ringing, id)
		}
	}
	g.calls.mu.RUnlock()
	for _, id := range ringing {
		g.stopRinging(id, func(uid string, _ *groupRingee) bool { return uid == userID })
	}
	if callID != "" {
		g.expel(ctx, callID, userID)
	}
}

// expel tira alguém da chamada e da mídia. Ele sai antes da sala WS, para não ver
// a própria saída como queda (e tentar voltar), e recebe o fim da chamada.
func (g *Groups) expel(ctx context.Context, callID, userID string) {
	s := g.calls
	s.leaveCallRoom(userID, callID)
	if err := s.leaveCall(ctx, callID, userID); err != nil {
		log.Printf("[call] tirar %s da chamada %s: %v", userID, callID, err)
	}
	s.publisher.SendToUser(userID, marshalEvent("call:ended", EndedEvent{CallID: callID}))
	if s.media == nil {
		return
	}
	if err := s.media.Remove(ctx, callID, userID); err != nil {
		log.Printf("[call] remove %s from media room %s failed: %v", userID, callID, err)
	}
}
