package natal

import (
	"context"
	"errors"
	"testing"
	"time"
)

var ctx = context.Background()

// Sorteio: 1,5% das levas (IntN(1000) < 15) é o Papai Noel dourado com um
// presente dourado; nas outras, 1 a 3 presentes, cada um raro com 8%.
func TestDraw(t *testing.T) {
	ids := 0
	newID := func() string { ids++; return string(rune('a' + ids - 1)) }
	cases := []struct {
		nome  string
		seq   []int
		santa bool
		kinds []string
	}{
		{"Papai Noel dourado", []int{14}, true, []string{KindDourado}},
		{"um comum", []int{15, 0, 8}, false, []string{KindComum}},
		{"três, o do meio raro", []int{999, 2, 50, 7, 99}, false, []string{KindComum, KindRaro, KindComum}},
		{"dois raros", []int{500, 1, 0, 7}, false, []string{KindRaro, KindRaro}},
	}
	for _, c := range cases {
		leva := draw(&seqRand{next: c.seq}, newID)
		if leva.Santa != c.santa || len(leva.Gifts) != len(c.kinds) {
			t.Fatalf("%s: leva = %+v", c.nome, leva)
		}
		for i, g := range leva.Gifts {
			if g.Kind != c.kinds[i] || g.ID == "" {
				t.Errorf("%s: presente %d = %+v, quero %s", c.nome, i, g, c.kinds[i])
			}
		}
	}
}

func TestPointsByKind(t *testing.T) {
	if points[KindComum] != 1 || points[KindRaro] != 3 || points[KindDourado] != 10 {
		t.Fatalf("points = %v", points)
	}
}

// O último nível vem do catálogo do badge, não de um número solto.
func TestGoalIsTheLastTier(t *testing.T) {
	if got := goal(); got != 1000 {
		t.Fatalf("goal = %d", got)
	}
}

func TestSeasonAndChristmas(t *testing.T) {
	cases := []struct {
		nome          string
		at            time.Time
		open, natal25 bool
	}{
		{"30/11 23:59", brt(2026, 11, 30, 23, 59), false, false},
		{"01/12 00:00", brt(2026, 12, 1, 0, 0), true, false},
		{"24/12 23:59", brt(2026, 12, 24, 23, 59), true, false},
		{"25/12 00:00", brt(2026, 12, 25, 0, 0), true, true},
		{"25/12 23:59", brt(2026, 12, 25, 23, 59), true, true},
		{"26/12 00:00", brt(2026, 12, 26, 0, 0), true, false},
		{"05/01 23:59", brt(2027, 1, 5, 23, 59), true, false},
		{"06/01 00:00", brt(2027, 1, 6, 0, 0), false, false},
		// 25/12 02:00 UTC ainda é 24/12 em Brasília.
		{"25/12 02:00 UTC", time.Date(2026, 12, 25, 2, 0, 0, 0, time.UTC), true, false},
	}
	for _, c := range cases {
		if got := inSeason(c.at); got != c.open {
			t.Errorf("%s: inSeason = %v", c.nome, got)
		}
		if got := isChristmas(c.at); got != c.natal25 {
			t.Errorf("%s: isChristmas = %v", c.nome, got)
		}
	}
}

func TestLevaAndPegar(t *testing.T) {
	r := newRig()
	r.rand.next = []int{500, 1, 7, 50} // dois presentes: raro e comum
	leva, err := r.s.Leva(ctx, "ana")
	if err != nil || leva.Santa || len(leva.Gifts) != 2 {
		t.Fatalf("Leva = %+v, %v", leva, err)
	}
	got, err := r.s.Pegar(ctx, "ana", leva.Gifts[0].ID)
	if err != nil || got != (Caught{Gained: 3, Total: 3}) {
		t.Fatalf("Pegar raro = %+v, %v", got, err)
	}
	got, err = r.s.Pegar(ctx, "ana", leva.Gifts[1].ID)
	if err != nil || got != (Caught{Gained: 1, Total: 4}) {
		t.Fatalf("Pegar comum = %+v, %v", got, err)
	}
	// Cada id vale uma vez.
	if _, err := r.s.Pegar(ctx, "ana", leva.Gifts[0].ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("pegar de novo: %v", err)
	}
}

func TestPegarDourado(t *testing.T) {
	r := newRig()
	r.rand.next = []int{0}
	leva, _ := r.s.Leva(ctx, "ana")
	if !leva.Santa {
		t.Fatalf("leva = %+v", leva)
	}
	if got, err := r.s.Pegar(ctx, "ana", leva.Gifts[0].ID); err != nil || got.Gained != 10 {
		t.Fatalf("Pegar dourado = %+v, %v", got, err)
	}
}

// Presente de outra pessoa, id inventado e presente vencido: 404.
func TestPegarNotFound(t *testing.T) {
	r := newRig()
	leva, _ := r.s.Leva(ctx, "ana")
	id := leva.Gifts[0].ID
	if _, err := r.s.Pegar(ctx, "bia", id); !errors.Is(err, ErrNotFound) {
		t.Fatalf("de outra pessoa: %v", err)
	}
	if _, err := r.s.Pegar(ctx, "ana", "inventado"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("inventado: %v", err)
	}
	r.clock.add(60 * time.Second)
	r.s.pending.mu.Lock()
	r.s.pending.byUser["ana"].gifts["extra"] = KindComum
	r.s.pending.mu.Unlock()
	if _, err := r.s.Pegar(ctx, "ana", "extra"); err != nil {
		t.Fatalf("aos 60 s ainda vale: %v", err)
	}
	r.clock.add(time.Second)
	if _, err := r.s.Pegar(ctx, "ana", id); !errors.Is(err, ErrNotFound) {
		t.Fatalf("depois de 60 s: %v", err)
	}
}

// Leva antes dos 110 s: too_soon com os segundos que faltam (arredondados
// para cima); leva nova descarta os pendentes da anterior.
func TestLevaInterval(t *testing.T) {
	r := newRig()
	first, _ := r.s.Leva(ctx, "ana")
	r.clock.add(50*time.Second + 500*time.Millisecond)
	_, err := r.s.Leva(ctx, "ana")
	var soon *TooSoonError
	if !errors.As(err, &soon) || soon.RetryIn != 60 {
		t.Fatalf("Leva cedo = %v", err)
	}
	if _, err := r.s.Leva(ctx, "bia"); err != nil {
		t.Fatalf("outra conta tem o próprio intervalo: %v", err)
	}
	r.clock.add(59*time.Second + 500*time.Millisecond) // 110 s
	if _, err := r.s.Leva(ctx, "ana"); err != nil {
		t.Fatalf("Leva aos 110 s: %v", err)
	}
	if _, err := r.s.Pegar(ctx, "ana", first.Gifts[0].ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("presente da leva anterior: %v", err)
	}
}

// O mapa de pendentes não cresce sem limite: quem já pode pedir outra leva
// sai na próxima varredura.
func TestPendingSweep(t *testing.T) {
	r := newRig()
	for _, id := range []string{"ana", "bia", "caio"} {
		r.s.Leva(ctx, id)
	}
	r.clock.add(minInterval)
	r.s.Leva(ctx, "dani")
	r.s.pending.mu.Lock()
	n := len(r.s.pending.byUser)
	r.s.pending.mu.Unlock()
	if n != 1 {
		t.Fatalf("pendentes = %d, quero só a dani", n)
	}
}

func TestClosedOutsideSeason(t *testing.T) {
	r := newRig()
	r.clock.set(brt(2027, 1, 6, 0, 0))
	if _, err := r.s.Leva(ctx, "ana"); !errors.Is(err, ErrClosed) {
		t.Fatalf("Leva fora: %v", err)
	}
	if _, err := r.s.Pegar(ctx, "ana", "p1"); !errors.Is(err, ErrClosed) {
		t.Fatalf("Pegar fora: %v", err)
	}
	st, err := r.s.Status(ctx, "ana")
	if err != nil || st.Open {
		t.Fatalf("Status fora = %+v, %v", st, err)
	}
}

func TestNotEligible(t *testing.T) {
	r := newRig()
	r.store.notReal["bot"] = true
	if _, err := r.s.Status(ctx, "bot"); !errors.Is(err, ErrNotEligible) {
		t.Fatalf("Status: %v", err)
	}
	if _, err := r.s.Leva(ctx, "bot"); !errors.Is(err, ErrNotEligible) {
		t.Fatalf("Leva: %v", err)
	}
	if _, err := r.s.Pegar(ctx, "bot", "p1"); !errors.Is(err, ErrNotEligible) {
		t.Fatalf("Pegar: %v", err)
	}
}

func TestStoreErrors(t *testing.T) {
	r := newRig()
	leva, _ := r.s.Leva(ctx, "ana")
	r.counter.fail = true
	if _, err := r.s.Pegar(ctx, "ana", leva.Gifts[0].ID); err == nil || errors.Is(err, ErrNotFound) {
		t.Fatalf("Pegar com o banco fora: %v", err)
	}
	r.store.fail = true
	if _, err := r.s.Status(ctx, "ana"); err == nil || errors.Is(err, ErrNotEligible) {
		t.Fatalf("Status com o banco fora: %v", err)
	}
}

func TestStatusBoost(t *testing.T) {
	r := newRig()
	r.store.counts["ana"] = 57
	r.store.counts["bia"] = 1000
	cases := []struct {
		user           string
		at             time.Time
		total          int64
		earned, active bool
	}{
		{"ana", brt(2026, 12, 18, 15, 0), 57, false, false},
		{"ana", brt(2026, 12, 25, 15, 0), 57, false, false},
		{"bia", brt(2026, 12, 18, 15, 0), 1000, true, false},
		{"bia", brt(2026, 12, 25, 15, 0), 1000, true, true},
	}
	for _, c := range cases {
		r.clock.set(c.at)
		st, err := r.s.Status(ctx, c.user)
		want := Status{Total: c.total, Open: true, Boost: Boost{Percent: 100, Earned: c.earned, Active: c.active}}
		if err != nil || st != want {
			t.Errorf("%s em %s: Status = %+v, %v", c.user, c.at, st, err)
		}
	}
}

// Fora do dia 25/12 (Brasília) o bônus nem consulta o banco; no dia, uma
// consulta só, pelos ids pedidos e com o limite do último nível.
func TestBonus(t *testing.T) {
	r := newRig()
	r.store.counts["bia"] = 1000
	r.store.counts["ana"] = 999
	ids := []string{"ana", "bia", "caio"}
	if got := r.s.Bonus(ctx, brt(2026, 12, 24, 23, 59), ids); len(got) != 0 || len(r.store.atLeast) != 0 {
		t.Fatalf("24/12: bônus = %v, consultas = %v", got, r.store.atLeast)
	}
	got := r.s.Bonus(ctx, brt(2026, 12, 25, 10, 0), ids)
	if len(got) != 1 || got["bia"] != 100 {
		t.Fatalf("25/12: bônus = %v", got)
	}
	if len(r.store.atLeast) != 1 || r.store.atLeast[0] != "presentes [ana bia caio] >= 1000" {
		t.Fatalf("consultas = %v", r.store.atLeast)
	}
	if got := r.s.Bonus(ctx, brt(2026, 12, 25, 10, 0), nil); len(got) != 0 || len(r.store.atLeast) != 1 {
		t.Fatalf("sem ninguém: bônus = %v, consultas = %v", got, r.store.atLeast)
	}
	r.store.fail = true
	if got := r.s.Bonus(ctx, brt(2026, 12, 25, 10, 0), ids); len(got) != 0 {
		t.Fatalf("banco fora: bônus = %v", got)
	}
}
