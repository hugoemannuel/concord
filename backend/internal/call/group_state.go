package call

import (
	"context"
	"log"
	"slices"
	"time"
)

// O que quem está fora sabe da chamada do grupo: o evento call:group vai a todos
// do grupo (sala user:<id>) com o estado inteiro a cada mudança. Estado inteiro,
// e não diferença: perder um evento se conserta no próximo.

const groupPublishTimeout = 3 * time.Second

// GroupCallState é a chamada em andamento num grupo, como uma pessoa dele a vê.
// Só ids: o app já tem o nome e a foto de quem é do grupo.
type GroupCallState struct {
	ConversationID string     `json:"conversation_id"`
	CallID         string     `json:"call_id"`
	InitiatorID    string     `json:"initiator_id,omitempty"`
	StartedAt      *time.Time `json:"started_at,omitempty"`
	Participants   []string   `json:"participants"`
	// Ringing: quem ela está chamando agora. Sem o meu id, parou de tocar aqui.
	Ringing []string `json:"ringing"`
	Ended   bool     `json:"ended,omitempty"`
}

// groupView é a foto da chamada, de onde sai o estado de cada pessoa.
type groupView struct {
	state  GroupCallState
	silent map[string]bool
}

// as: o estado como viewerID o vê; tira o próprio toque de quem bloqueou quem ligou.
func (v groupView) as(viewerID string) GroupCallState {
	st := v.state
	if v.silent[viewerID] {
		st.Ringing = slices.DeleteFunc(slices.Clone(st.Ringing), func(id string) bool { return id == viewerID })
	}
	return st
}

// view fotografa a chamada; ok=false se ela não existe ou acabou de esvaziar (o
// fim é avisado à parte).
func (g *Groups) view(callID string) (groupView, bool) {
	s := g.calls
	s.mu.RLock()
	defer s.mu.RUnlock()
	ac, room := s.calls[callID], s.ring.groups[callID]
	if ac == nil || room == nil || len(ac.participants) == 0 {
		return groupView{}, false
	}
	startedAt := ac.info.StartedAt
	v := groupView{silent: make(map[string]bool), state: GroupCallState{
		ConversationID: room.conversationID, CallID: callID, InitiatorID: ac.info.InitiatorID,
		StartedAt: &startedAt, Ringing: []string{},
	}}
	for _, p := range participantInfosLocked(callID, ac) {
		v.state.Participants = append(v.state.Participants, p.UserID)
	}
	for id, r := range room.ringing {
		v.state.Ringing = append(v.state.Ringing, id)
		v.silent[id] = r.silent
	}
	slices.Sort(v.state.Ringing)
	return v, true
}

// publish manda o estado da chamada a todos do grupo.
func (g *Groups) publish(callID string) {
	conversationID := g.conversationOf(callID)
	if conversationID == "" {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), groupPublishTimeout)
	defer cancel()
	g.pubMu.Lock()
	defer g.pubMu.Unlock()
	members, err := g.Directory.ParticipantIDs(ctx, conversationID)
	if err != nil {
		log.Printf("[call] avisar o grupo %s: %v", conversationID, err)
		return
	}
	v, ok := g.view(callID)
	if !ok {
		return
	}
	for _, id := range members {
		g.calls.publisher.SendToUser(id, marshalEvent("call:group", v.as(id)))
	}
}

// ended: a chamada acabou. O grupo inteiro sabe, e quem ainda ouvia o toque para.
func (g *Groups) ended(callID string) {
	g.calls.mu.Lock()
	room := g.calls.ring.groups[callID]
	delete(g.calls.ring.groups, callID)
	g.calls.mu.Unlock()
	if room == nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), groupPublishTimeout)
	defer cancel()
	g.pubMu.Lock()
	defer g.pubMu.Unlock()
	members, err := g.Directory.ParticipantIDs(ctx, room.conversationID)
	if err != nil {
		log.Printf("[call] avisar o fim ao grupo %s: %v", room.conversationID, err)
		return
	}
	g.calls.sendToAll(members, endedState(room.conversationID, callID))
}

func endedState(conversationID, callID string) []byte {
	return marshalEvent("call:group", GroupCallState{
		ConversationID: conversationID, CallID: callID, Participants: []string{}, Ringing: []string{}, Ended: true,
	})
}

// List: as chamadas em andamento nos grupos de userID (ao abrir o app e ao reconectar).
func (g *Groups) List(ctx context.Context, userID string) ([]GroupCallState, error) {
	byConversation := make(map[string]string)
	var ids []string
	g.calls.mu.RLock()
	for callID, room := range g.calls.ring.groups {
		byConversation[room.conversationID] = callID
		ids = append(ids, room.conversationID)
	}
	g.calls.mu.RUnlock()
	out := []GroupCallState{}
	if len(ids) == 0 {
		return out, nil
	}
	mine, err := g.Directory.MemberOf(ctx, userID, ids)
	if err != nil {
		return nil, err
	}
	for _, conversationID := range mine {
		if v, ok := g.view(byConversation[conversationID]); ok {
			out = append(out, v.as(userID))
		}
	}
	return out, nil
}
