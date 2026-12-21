package call

import (
	"context"
	"errors"
	"fmt"
	"log"
	"sync"
	"time"

	"gin-quickstart/backend/internal/conversation"

	"github.com/google/uuid"
)

// Chamada da conversa em grupo (ADR 0121). Ela é do grupo, como a de um canal de
// voz: quem é do grupo entra e sai quando quer e ela acaba quando o último sai.
// O toque é à parte, por pessoa (group_ring.go), e quem está fora acompanha pelo
// evento call:group (group_state.go).

// GroupDirectory é o que a chamada usa das conversas (conversation.Service).
type GroupDirectory interface {
	FindByID(ctx context.Context, id string) (*conversation.Conversation, error)
	ParticipantIDs(ctx context.Context, id string) ([]string, error)
	IsParticipant(ctx context.Context, id string, userID string) (bool, error)
	// MemberOf: dessas conversas, as de que userID participa.
	MemberOf(ctx context.Context, userID string, conversationIDs []string) ([]string, error)
}

// GroupDeps: o que decide quem é chamado.
type GroupDeps struct {
	Directory GroupDirectory
	// BlockersOf: quem, entre userIDs, bloqueou callerID.
	BlockersOf func(ctx context.Context, callerID string, userIDs []string) ([]string, error)
	// Status é o status que os outros veem ("dnd" não toca).
	Status func(userID string) string
}

// Groups cuida das chamadas em grupo sobre o mesmo estado do Service (s.mu).
type Groups struct {
	calls *Service
	GroupDeps

	// pubMu: um aviso por vez, para o último call:group ser sempre o mais novo.
	pubMu  sync.Mutex
	onRing []func(GroupRing)
}

// groupRoom é a parte da chamada que só o grupo tem (em s.ring.groups, sob s.mu).
type groupRoom struct {
	conversationID string
	ringing        map[string]*groupRingee
}

func newGroupRoom(conversationID string) *groupRoom {
	return &groupRoom{conversationID: conversationID, ringing: make(map[string]*groupRingee)}
}

func NewGroups(calls *Service, deps GroupDeps) *Groups {
	g := &Groups{calls: calls, GroupDeps: deps}
	calls.OnParticipantLeft(func(callID, _ string) { g.publish(callID) })
	calls.OnCallEnded(g.ended)
	return g
}

// Has: a chamada é de um grupo (e está em andamento).
func (g *Groups) Has(callID string) bool {
	if g == nil {
		return false
	}
	return g.conversationOf(callID) != ""
}

func (g *Groups) conversationOf(callID string) string {
	g.calls.mu.RLock()
	defer g.calls.mu.RUnlock()
	if room := g.calls.ring.groups[callID]; room != nil {
		return room.conversationID
	}
	return ""
}

// callOf: a chamada em andamento no grupo ("" se não há).
func (g *Groups) callOf(conversationID string) string {
	g.calls.mu.RLock()
	defer g.calls.mu.RUnlock()
	if ac := g.calls.findActiveByScopeLocked(TypeDM, conversationID); ac != nil {
		return ac.info.ID
	}
	return ""
}

// Start liga para o grupo. Se já há chamada nele, entra nela sem chamar ninguém
// de novo: duas pessoas ligando juntas caem na mesma.
func (g *Groups) Start(ctx context.Context, userID, conversationID string) (*Call, error) {
	conv, err := g.Directory.FindByID(ctx, conversationID)
	if err != nil {
		return nil, ErrNotFound
	}
	if !conv.IsGroup() {
		return nil, ErrNotParticipant
	}
	if err := g.requireMember(ctx, conv.ID, userID); err != nil {
		return nil, err
	}
	e, err := g.calls.newEntry(ctx, userID)
	if err != nil {
		return nil, err
	}
	var targets []ringTarget
	if g.callOf(conv.ID) == "" {
		if targets, err = g.callable(ctx, conv.ID, userID, nil); err != nil {
			return nil, err
		}
	}
	if err := g.leaveOther(ctx, userID, conv.ID); err != nil {
		return nil, err
	}
	return g.open(ctx, conv, e, targets)
}

// open abre a chamada do grupo ou, se alguém abriu antes, entra nela. Procurar,
// criar e ocupar o lugar acontecem no mesmo s.mu.
func (g *Groups) open(ctx context.Context, conv *conversation.Conversation, e entry, targets []ringTarget) (*Call, error) {
	s := g.calls
	s.mu.Lock()
	if ac := s.findActiveByScopeLocked(TypeDM, conv.ID); ac != nil {
		st, err := g.seatLocked(ac, e)
		call := *ac.info
		s.mu.Unlock()
		if err != nil {
			return nil, err
		}
		return &call, g.seated(ctx, conv.ID, call.ID, st)
	}
	if _, busy := s.busy[e.userID]; busy {
		s.mu.Unlock()
		return nil, ErrBusy
	}
	ac := s.openGroupLocked(conv.ID, e.userID, time.Now())
	rung := g.ringLocked(ac, e.userID, targets)
	settleLocked(ac, s.ring.groups[ac.info.ID])
	call := *ac.info
	s.mu.Unlock()

	s.saveCall(ctx, call)
	if err := s.addParticipant(ctx, &CallParticipant{CallID: call.ID, UserID: e.userID, Role: RoleMember}); err != nil {
		log.Printf("[call] persist participant %s failed: %v", e.userID, err)
	}
	close(ac.saved)
	g.announceRing(ctx, conv, call, e.user, rung)
	return &call, g.stillMember(ctx, conv.ID, call.ID, e.userID)
}

// openGroupLocked cria a chamada tocando, só com quem ligou dentro.
func (s *Service) openGroupLocked(conversationID, initiatorID string, now time.Time) *activeCall {
	ac := &activeCall{
		info: &Call{
			ID:             uuid.New().String(),
			Type:           TypeGroup,
			ConversationID: &conversationID,
			InitiatorID:    initiatorID,
			Status:         StatusRinging,
			StartedAt:      now,
		},
		participants: map[string]*participantState{
			initiatorID: {userID: initiatorID, role: RoleMember, joinedAt: now},
		},
		saved: make(chan struct{}),
	}
	s.calls[ac.info.ID] = ac
	s.busy[initiatorID] = ac.info.ID
	s.ring.groups[ac.info.ID] = newGroupRoom(conversationID)
	return ac
}

// Join: atender ou entrar depois, enquanto houver gente dentro. Em outra chamada,
// sai dela.
func (g *Groups) Join(ctx context.Context, callID, userID string) error {
	return g.join(ctx, callID, userID, g.leaveOther)
}

// Rejoin: o app voltou de uma queda e se registra de novo sozinho. A pessoa pode
// ter ido para outra chamada em outro aparelho: aí é ErrBusy, sem tirá-la de lá.
func (g *Groups) Rejoin(ctx context.Context, callID, userID string) error {
	return g.join(ctx, callID, userID, func(context.Context, string, string) error { return nil })
}

func (g *Groups) join(ctx context.Context, callID, userID string, leaveOther func(ctx context.Context, userID, conversationID string) error) error {
	conversationID := g.conversationOf(callID)
	if conversationID == "" {
		return ErrNotFound
	}
	if err := g.requireMember(ctx, conversationID, userID); err != nil {
		return err
	}
	e, err := g.calls.newEntry(ctx, userID)
	if err != nil {
		return err
	}
	if err := leaveOther(ctx, userID, conversationID); err != nil {
		return err
	}
	s := g.calls
	s.mu.Lock()
	ac := s.calls[callID]
	if ac == nil {
		s.mu.Unlock()
		return ErrNotFound
	}
	st, err := g.seatLocked(ac, e)
	s.mu.Unlock()
	if err != nil {
		return err
	}
	return g.seated(ctx, conversationID, callID, st)
}

// seatLocked põe a pessoa na chamada; para de tocar para ela (sob s.mu).
func (g *Groups) seatLocked(ac *activeCall, e entry) (*seat, error) {
	st, err := g.calls.seatLocked(ac, e, time.Now())
	if err != nil {
		return nil, err
	}
	if room := g.calls.ring.groups[ac.info.ID]; room != nil {
		delete(room.ringing, e.userID)
		g.calls.ring.answered(room.conversationID, e.userID)
	}
	return st, nil
}

// seated grava e avisa a entrada (st nil: a pessoa já estava na chamada).
func (g *Groups) seated(ctx context.Context, conversationID, callID string, st *seat) error {
	if st == nil {
		return nil
	}
	g.calls.finishJoin(ctx, st)
	g.publish(callID)
	return g.stillMember(ctx, conversationID, callID, st.entry.userID)
}

// stillMember: quem foi tirado do grupo enquanto entrava não fica na chamada (o
// gancho da remoção pode ter rodado antes de ele ocupar o lugar).
func (g *Groups) stillMember(ctx context.Context, conversationID, callID, userID string) error {
	err := g.requireMember(ctx, conversationID, userID)
	if !errors.Is(err, ErrNotParticipant) {
		return nil // é do grupo, ou o banco falhou: sem saber, não tira ninguém
	}
	g.expel(context.WithoutCancel(ctx), callID, userID)
	return err
}

func (g *Groups) requireMember(ctx context.Context, conversationID, userID string) error {
	ok, err := g.Directory.IsParticipant(ctx, conversationID, userID)
	if err != nil {
		return fmt.Errorf("participante do grupo: %w", err)
	}
	if !ok {
		return ErrNotParticipant
	}
	return nil
}

// leaveOther: uma conexão de voz por pessoa. Quem está em outra call sai dela.
func (g *Groups) leaveOther(ctx context.Context, userID, conversationID string) error {
	g.calls.mu.RLock()
	from := g.calls.otherCallLocked(userID, conversationID)
	g.calls.mu.RUnlock()
	if from == "" {
		return nil
	}
	return g.calls.leaveForSwitch(ctx, userID, from)
}
