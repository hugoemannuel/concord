package level

import (
	"context"
	"testing"
	"time"
)

// fakeBonus: bônus pessoal fixo por pessoa; guarda quem foi pedido.
type fakeBonus struct {
	percent map[string]int
	asked   [][]string
}

func (f *fakeBonus) Bonus(_ context.Context, _ time.Time, userIDs []string) map[string]int {
	f.asked = append(f.asked, userIDs)
	return f.percent
}

// O bônus pessoal soma ao evento antes do buff da call: call A (200%) com
// feriado 3x e +1x da pessoa = 200% × 400% = 8x; quem não tem bônus fica no
// buff × evento.
func TestPersonalBonusAddsToEvent(t *testing.T) {
	s, store, _, _ := newTestService(usersN(10)...)
	bonus := &fakeBonus{percent: map[string]int{"ua": 100}}
	s.WithEvents(fakeEvents{300}).WithPersonalBonus(bonus)
	run(s, t0, 6)
	if got := store.xp["ua"]; got != XPPerMinute*8 {
		t.Errorf("com bônus: xp = %d, quero %d", got, XPPerMinute*8)
	}
	if got := store.xp["ub"]; got != XPPerMinute*6 {
		t.Errorf("sem bônus: xp = %d, quero %d", got, XPPerMinute*6)
	}
	if len(bonus.asked) != 6 || len(bonus.asked[0]) != 10 {
		t.Fatalf("pedidos = %v", bonus.asked)
	}
}

// Sem evento, o bônus soma aos 100% de base.
func TestPersonalBonusWithoutEvents(t *testing.T) {
	s, store, _, _ := newTestService("ana", "bia")
	s.WithPersonalBonus(&fakeBonus{percent: map[string]int{"ana": 100}})
	run(s, t0, 6)
	if got := store.xp["ana"]; got != XPPerMinute*2 {
		t.Errorf("xp = %d, quero %d", got, XPPerMinute*2)
	}
}

// Ninguém em call: a fonte de bônus nem é consultada.
func TestPersonalBonusSkipsEmptyCalls(t *testing.T) {
	s, _, _, _ := newTestService()
	bonus := &fakeBonus{}
	s.WithPersonalBonus(bonus)
	run(s, t0, 6)
	if len(bonus.asked) != 0 {
		t.Fatalf("pedidos = %v", bonus.asked)
	}
}
