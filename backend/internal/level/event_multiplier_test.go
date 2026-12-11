package level

import (
	"testing"
	"time"
)

// fakeEvents: evento de XP com multiplicador fixo (em %) em toda hora.
type fakeEvents struct{ percent int }

func (f fakeEvents) Multiplier(time.Time) int { return f.percent }

// O evento de XP multiplica por cima do buff da call: call A (200%) com
// evento 2x dá 400%; sem buff, só o evento.
func TestEventMultipliesBoost(t *testing.T) {
	cases := []struct {
		users, event int
		want         int64
	}{
		{2, 200, XPPerMinute * 2},         // call normal + evento 2x
		{10, 200, XPPerMinute * 4},        // call A (200%) × 2x = 400%
		{3, 300, XPPerMinute * 375 / 100}, // D (125%) × feriado 3x = 37,5 → 37
		{10, 100, XPPerMinute * 2},        // sem evento: só o buff
	}
	for _, c := range cases {
		s, store, _, _ := newTestService(usersN(c.users)...)
		s.WithEvents(fakeEvents{c.event})
		run(s, t0, 6)
		if got := store.xp["ua"]; got != c.want {
			t.Errorf("%d pessoas, evento %d%%: xp = %d, quero %d", c.users, c.event, got, c.want)
		}
	}
}

// Sem fonte de eventos (nil), nada muda.
func TestNoEventsSourceKeepsBoost(t *testing.T) {
	s, store, _, _ := newTestService(usersN(10)...)
	run(s, t0, 6)
	if got := store.xp["ua"]; got != XPPerMinute*2 {
		t.Errorf("xp = %d, quero %d", got, XPPerMinute*2)
	}
}
