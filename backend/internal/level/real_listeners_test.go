package level

import (
	"context"
	"testing"
	"time"

	"gin-quickstart/backend/internal/call"
)

type fakeCalls struct{ snaps []call.CallSnapshot }

func (f fakeCalls) CallSnapshots() []call.CallSnapshot { return f.snaps }

type fakeRealCache struct{ real map[string]bool }

func (f fakeRealCache) Lookup(_ context.Context, ids []string, _ time.Time) map[string]bool {
	out := map[string]bool{}
	for _, id := range ids {
		out[id] = f.real[id]
	}
	return out
}

// Anti-farm (20/12/2026): o XP de voz (e com ele o badge Voz e o nível) só
// conta com outra conta real ouvindo; um visitante pelo link não basta.
func TestXPDeVozSoComOutraContaRealOuvindo(t *testing.T) {
	s, store, _, _ := newTestService("ana", "bia")
	calls := fakeCalls{snaps: []call.CallSnapshot{{CallID: "call-1", Listeners: []string{"ana", "bia", "visitante"}}}}
	s.WithRealListeners(calls, fakeRealCache{real: map[string]bool{"ana": true}})

	// Bia ainda não confirmou o e-mail: a Ana só tem ela e um visitante
	// ouvindo (nada); a Bia tem a Ana, que é conta real (ganha).
	now := run(s, t0, 6)
	if store.xp["ana"] != 0 || store.xp["bia"] != XPPerMinute {
		t.Fatalf("xp: ana=%d bia=%d, want 0 e %d", store.xp["ana"], store.xp["bia"], XPPerMinute)
	}

	// Bia confirmou: as duas ganham.
	s.WithRealListeners(calls, fakeRealCache{real: map[string]bool{"ana": true, "bia": true}})
	run(s, now, 6)
	if store.xp["ana"] != XPPerMinute || store.xp["bia"] != 2*XPPerMinute {
		t.Fatalf("xp com as duas contas reais: ana=%d bia=%d, want %d e %d", store.xp["ana"], store.xp["bia"], XPPerMinute, 2*XPPerMinute)
	}
}

func TestHeardByReal(t *testing.T) {
	listeners := map[string][]string{"c1": {"ana", "bia"}, "c2": {"caio"}}
	real := map[string]bool{"ana": true, "bia": true, "caio": true}
	active := []call.VoiceActivity{{UserID: "ana", CallID: "c1"}, {UserID: "caio", CallID: "c2"}, {UserID: "duda", CallID: "c3"}}
	got := heardByReal(active, listeners, real)
	if len(got) != 1 || got[0].UserID != "ana" {
		t.Fatalf("heardByReal = %+v, want só ana (caio sozinho; c3 sem foto)", got)
	}
}
