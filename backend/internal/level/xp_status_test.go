package level

import (
	"context"
	"encoding/json"
	"strings"
	"sync"
	"testing"

	"gin-quickstart/backend/internal/call"
)

type statusPublisher struct {
	mu     sync.Mutex
	events map[string][]XPStatusEvent
}

func newStatusPublisher() *statusPublisher {
	return &statusPublisher{events: make(map[string][]XPStatusEvent)}
}

func (p *statusPublisher) record(target string, raw []byte) {
	var ev struct {
		Type    string          `json:"type"`
		Payload json.RawMessage `json:"payload"`
	}
	if err := json.Unmarshal(raw, &ev); err != nil || ev.Type != "voice:xp_status" {
		return
	}
	var st XPStatusEvent
	if err := json.Unmarshal(ev.Payload, &st); err != nil {
		return
	}
	userID := strings.TrimPrefix(target, "user:")
	p.mu.Lock()
	defer p.mu.Unlock()
	p.events[userID] = append(p.events[userID], st)
}

func (p *statusPublisher) SendToUser(userID string, event []byte) { p.record("user:"+userID, event) }
func (p *statusPublisher) BroadcastToCall(string, []byte)         {}
func (p *statusPublisher) BroadcastToRoom(string, []byte)         {}

type mutableCalls struct {
	snaps []call.CallSnapshot
}

func (m *mutableCalls) CallSnapshots() []call.CallSnapshot { return m.snaps }

func TestXPStatusNoSpamWhenEarning(t *testing.T) {
	s, _, _, _ := newTestService("ana", "bia")
	pub := newStatusPublisher()
	s.publisher = pub
	calls := &mutableCalls{snaps: []call.CallSnapshot{{
		CallID:       "call-1",
		Participants: []string{"ana", "bia"},
		Listeners:    []string{"ana", "bia"},
	}}}
	s.WithRealListeners(calls, fakeRealCache{real: map[string]bool{"ana": true, "bia": true}})

	run(s, t0, 3)
	if len(pub.events) != 0 {
		t.Fatalf("esperava nenhum evento ganhando XP desde o início, veio %+v", pub.events)
	}
}

func TestXPStatusReasonsAndRecovery(t *testing.T) {
	s, _, _, voice := newTestService("ana", "bia", "caio", "duda", "eva")
	pub := newStatusPublisher()
	s.publisher = pub
	// ana: ganhando; bia: mutada (em Listeners, fora de active); caio: surdo (!Listeners);
	// duda: AFK (em Away, fora de active); eva: visitante não real ouvindo sozinha a ana?
	// Para testar no_listeners, colocamos eva numa call sozinha e zeca só com visitante.
	serverID := "server-1"
	voice.active = []call.VoiceActivity{
		{UserID: "ana", CallID: "call-1", ServerID: &serverID},
	}
	calls := &mutableCalls{snaps: []call.CallSnapshot{
		{
			CallID:       "call-1",
			Participants: []string{"ana", "bia", "caio", "duda"},
			Listeners:    []string{"ana", "bia", "duda"},
			Away:         []string{"duda"},
		},
		{
			CallID:       "call-2",
			Participants: []string{"eva"},
			Listeners:    []string{"eva"},
		},
		{
			CallID:       "call-3",
			Participants: []string{"zeca", "vis"},
			Listeners:    []string{"zeca", "vis"},
		},
	}}
	real := map[string]bool{"ana": true, "bia": true, "caio": true, "duda": true, "eva": true, "zeca": true}
	s.WithRealListeners(calls, fakeRealCache{real: real})

	now := run(s, t0, 2)

	want := map[string]string{
		"bia":  PauseMuted,
		"caio": PauseMuted,
		"duda": PauseAFK,
		"eva":  PauseNoListeners,
		"zeca": PauseNoListeners,
		// vis está fora de active, mas tem zeca (real) ouvindo: motivo restante é muted.
		"vis": PauseMuted,
	}
	if len(pub.events["ana"]) != 0 {
		t.Fatalf("ana ganhando XP não deveria receber evento: %+v", pub.events["ana"])
	}
	for id, reason := range want {
		evs := pub.events[id]
		if len(evs) != 2 {
			t.Fatalf("%s: esperava 2 heartbeats, veio %d (%+v)", id, len(evs), evs)
		}
		for _, ev := range evs {
			if ev.Earning || ev.Reason != reason {
				t.Errorf("%s: got %+v, want earning=false reason=%q", id, ev, reason)
			}
		}
	}

	// duda volta a falar: recebe um único earning=true e silencia depois.
	voice.active = append(voice.active, call.VoiceActivity{UserID: "duda", CallID: "call-1", ServerID: &serverID})
	calls.snaps[0].Away = nil
	now = run(s, now, 2)
	dudaEvents := pub.events["duda"]
	if len(dudaEvents) != 3 {
		t.Fatalf("duda após voltar a falar: esperava 3 eventos (2 afk + 1 earning), veio %+v", dudaEvents)
	}
	last := dudaEvents[2]
	if !last.Earning || last.Reason != "" || last.CallID != "call-1" {
		t.Fatalf("duda último evento = %+v, want earning=true sem reason", last)
	}

	// eva sai da call: removida de lastStatus.
	calls.snaps = calls.snaps[:1]
	s.tick(context.Background(), now.Add(tickInterval))
	if _, still := s.lastStatus["eva"]; still {
		t.Fatalf("eva saiu da call mas continuou em lastStatus: %+v", s.lastStatus)
	}
}

func TestXPStatusIgnoresRaceWhenVoiceInSnapshot(t *testing.T) {
	s, _, _, voice := newTestService("ana", "bia")
	pub := newStatusPublisher()
	s.publisher = pub
	// Simula race entre ActiveVoiceUsers() e CallSnapshots(): bia entrou/desmutou
	// entre os dois locks, então ficou fora de voice.active, mas já está em snap.Voice.
	serverID := "server-1"
	voice.active = []call.VoiceActivity{
		{UserID: "ana", CallID: "call-1", ServerID: &serverID},
	}
	calls := &mutableCalls{snaps: []call.CallSnapshot{{
		CallID:       "call-1",
		Participants: []string{"ana", "bia"},
		Listeners:    []string{"ana", "bia"},
		Voice:        []string{"ana", "bia"},
	}}}
	s.WithRealListeners(calls, fakeRealCache{real: map[string]bool{"ana": true, "bia": true}})

	run(s, t0, 1)
	if len(pub.events["bia"]) != 0 {
		t.Fatalf("bia elegível no snapshot não deveria receber pausa por race: %+v", pub.events["bia"])
	}
}

func TestXPStatusWithoutRealListenersDisabled(t *testing.T) {
	s, _, pub, _ := newTestService("ana")
	run(s, t0, 1)
	for _, sent := range pub.sent {
		if strings.Contains(sent, "voice:xp_status") {
			t.Fatalf("sem WithRealListeners não deve emitir voice:xp_status: %v", pub.sent)
		}
	}
}
