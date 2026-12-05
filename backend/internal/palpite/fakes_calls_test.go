package palpite

import (
	"context"
	"encoding/json"
	"sort"
	"sync"

	"gin-quickstart/backend/internal/call"
)

// fakeCalls: participantes, quem transmite e quem modera, por call.
type fakeCalls struct {
	mu           sync.Mutex
	participants map[string]map[string]bool
	sharing      map[string]map[string]bool
	moderators   map[string]bool
	// place: quem pertence ao lugar da call ("<call>|<pessoa>"): vê o canal
	// do servidor ou é da DM, mesmo fora da call.
	place map[string]bool
	snaps []call.CallSnapshot
}

func newFakeCalls() *fakeCalls {
	return &fakeCalls{participants: map[string]map[string]bool{}, sharing: map[string]map[string]bool{},
		moderators: map[string]bool{}, place: map[string]bool{}}
}

// leave tira a pessoa da call (ela pode seguir no lugar da call).
func (f *fakeCalls) leave(callID, userID string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.participants[callID], userID)
}

func (f *fakeCalls) BelongsToPlace(_ context.Context, callID, userID string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.place[callID+"|"+userID]
}

func (f *fakeCalls) join(callID string, users ...string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.participants[callID] == nil {
		f.participants[callID] = map[string]bool{}
	}
	for _, u := range users {
		f.participants[callID][u] = true
	}
}

func (f *fakeCalls) share(callID, userID string, on bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.sharing[callID] == nil {
		f.sharing[callID] = map[string]bool{}
	}
	f.sharing[callID][userID] = on
}

func (f *fakeCalls) IsParticipant(callID, userID string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.participants[callID][userID]
}

func (f *fakeCalls) ParticipantIDs(callID string) []string {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []string
	for u := range f.participants[callID] {
		out = append(out, u)
	}
	sort.Strings(out)
	return out
}

func (f *fakeCalls) IsSharing(callID, userID string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.sharing[callID][userID]
}

func (f *fakeCalls) Sharers(callID string) []string {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []string
	for u, on := range f.sharing[callID] {
		if on && f.participants[callID][u] {
			out = append(out, u)
		}
	}
	sort.Strings(out)
	return out
}

func (f *fakeCalls) CanModerate(_ context.Context, callID, userID string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.moderators[callID+"|"+userID]
}

func (f *fakeCalls) CallSnapshots() []call.CallSnapshot {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.snaps
}

// fakePub guarda os eventos publicados.
type fakePub struct {
	mu     sync.Mutex
	events []sentEvent
}

type sentEvent struct {
	room    string
	typ     string
	payload map[string]any
}

func (f *fakePub) record(room string, event []byte) {
	var env struct {
		Type    string         `json:"type"`
		Payload map[string]any `json:"payload"`
	}
	json.Unmarshal(event, &env)
	f.mu.Lock()
	defer f.mu.Unlock()
	f.events = append(f.events, sentEvent{room: room, typ: env.Type, payload: env.Payload})
}

func (f *fakePub) SendToUser(userID string, event []byte)      { f.record("user:"+userID, event) }
func (f *fakePub) BroadcastToCall(callID string, event []byte) { f.record("call:"+callID, event) }

func (f *fakePub) take() []sentEvent {
	f.mu.Lock()
	defer f.mu.Unlock()
	out := f.events
	f.events = nil
	return out
}
