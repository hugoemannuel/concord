package xpevent

import (
	"math/rand/v2"
	"testing"
	"time"
)

// fixedRNG devolve os valores em sequência (o último se repete).
type fixedRNG struct{ vals []int }

func (r *fixedRNG) IntN(n int) int {
	v := r.vals[0]
	if len(r.vals) > 1 {
		r.vals = r.vals[1:]
	}
	return v % n
}

func kindIndex(k Kind) int {
	for i, rk := range randomKinds {
		if rk == k {
			return i
		}
	}
	panic("tipo fora do sorteio")
}

// Cada tipo cai na janela dele, no dia sorteado (aqui: sem espalhar, o
// primeiro dia possível, quinta 8/10/2026).
func TestDrawJanelaDeCadaTipo(t *testing.T) {
	loc := saoPaulo()
	earliest := time.Date(2026, 10, 8, 0, 0, 0, 0, loc) // quinta
	casos := []struct {
		kind       Kind
		start, end time.Time
	}{
		{KindHappyHour, time.Date(2026, 10, 8, 19, 0, 0, 0, loc), time.Date(2026, 10, 8, 22, 0, 0, 0, loc)},
		{KindMadrugada, time.Date(2026, 10, 8, 0, 0, 0, 0, loc), time.Date(2026, 10, 8, 4, 0, 0, 0, loc)},
		{KindMaratona, time.Date(2026, 10, 8, 0, 0, 0, 0, loc), time.Date(2026, 10, 9, 0, 0, 0, 0, loc)},
		{KindWeekend, time.Date(2026, 10, 10, 0, 0, 0, 0, loc), time.Date(2026, 10, 12, 0, 0, 0, 0, loc)},
	}
	for _, c := range casos {
		ev := Draw(&fixedRNG{vals: []int{kindIndex(c.kind), 0}}, earliest, loc)
		if ev.Kind != c.kind || ev.Percent != 200 {
			t.Errorf("%s: evento = %+v", c.kind, ev)
			continue
		}
		if !ev.StartsAt.Equal(c.start) || !ev.EndsAt.Equal(c.end) {
			t.Errorf("%s: janela %s – %s, quero %s – %s", c.kind, ev.StartsAt, ev.EndsAt, c.start, c.end)
		}
	}
}

// Fim de semana sorteado em cima de feriado pula para o seguinte: 10–11/10
// encosta em 12/10 (Aparecida) só no fim, mas 14–15/11 cai em cima da
// Proclamação (15/11) e vai para 21–22/11.
func TestDrawPulaFeriado(t *testing.T) {
	loc := saoPaulo()
	earliest := time.Date(2026, 11, 13, 0, 0, 0, 0, loc)
	ev := Draw(&fixedRNG{vals: []int{kindIndex(KindWeekend), 0}}, earliest, loc)
	want := time.Date(2026, 11, 21, 0, 0, 0, 0, loc)
	if !ev.StartsAt.Equal(want) {
		t.Errorf("fim de semana = %s, quero %s", ev.StartsAt, want)
	}

	// Maratona no Natal vai para o dia 26.
	ev = Draw(&fixedRNG{vals: []int{kindIndex(KindMaratona), 0}}, time.Date(2026, 12, 25, 0, 0, 0, 0, loc), loc)
	if !ev.StartsAt.Equal(time.Date(2026, 12, 26, 0, 0, 0, 0, loc)) {
		t.Errorf("maratona = %s, quero 26/12", ev.StartsAt)
	}
}

// Nunca começa antes do permitido: Happy Hour sorteado às 20h do próprio dia
// vai para o dia seguinte.
func TestDrawNaoComecaAntesDoPermitido(t *testing.T) {
	loc := saoPaulo()
	earliest := time.Date(2026, 10, 8, 20, 0, 0, 0, loc)
	ev := Draw(&fixedRNG{vals: []int{kindIndex(KindHappyHour), 0}}, earliest, loc)
	if !ev.StartsAt.Equal(time.Date(2026, 10, 9, 19, 0, 0, 0, loc)) {
		t.Errorf("happy hour = %s, quero 9/10 às 19h", ev.StartsAt)
	}
}

// O Evento Surpresa é curto (30 min a 2 h) e começa entre 8h e 23h45.
func TestDrawSurpresaCurta(t *testing.T) {
	loc := saoPaulo()
	r := rand.New(rand.NewPCG(1, 2))
	earliest := time.Date(2026, 10, 1, 0, 0, 0, 0, loc)
	for i := 0; i < 200; i++ {
		ev := Draw(&surpresaRNG{r}, earliest, loc)
		if ev.Kind != KindSurpresa {
			t.Fatalf("tipo = %s", ev.Kind)
		}
		d := ev.EndsAt.Sub(ev.StartsAt)
		if d < 30*time.Minute || d > 2*time.Hour {
			t.Errorf("duração %s fora de 30 min–2 h", d)
		}
		if h := ev.StartsAt.In(loc).Hour(); h < 8 {
			t.Errorf("começa às %dh", h)
		}
	}
}

// surpresaRNG força o tipo Surpresa no primeiro sorteio e deixa o resto aleatório.
type surpresaRNG struct{ r *rand.Rand }

func (s *surpresaRNG) IntN(n int) int {
	if n == len(randomKinds) {
		return kindIndex(KindSurpresa)
	}
	return s.r.IntN(n)
}

// A frequência: sorteando em sequência (cada um a partir do fim do anterior),
// o intervalo é de pelo menos 10 dias, nenhum cai em feriado e a média fica
// perto de 2 por mês.
func TestNextEarliestFrequencia(t *testing.T) {
	loc := saoPaulo()
	r := rand.New(rand.NewPCG(7, 11))
	now := time.Date(2026, 1, 1, 12, 0, 0, 0, loc)
	var last *Event
	count := 0
	end := now.AddDate(4, 0, 0)
	for {
		ev := Draw(r, nextEarliest(now, last), loc)
		if !ev.StartsAt.Before(end) {
			break
		}
		if last != nil && ev.StartsAt.Sub(last.EndsAt) < minGap {
			t.Fatalf("intervalo de %s entre %s e %s", ev.StartsAt.Sub(last.EndsAt), last.EndsAt, ev.StartsAt)
		}
		if touchesHoliday(ev, loc) {
			t.Fatalf("sorteado em cima de feriado: %+v", ev)
		}
		count++
		last = &ev
	}
	perMonth := float64(count) / 48
	if perMonth < 1.5 || perMonth > 2.5 {
		t.Errorf("%.2f eventos por mês, quero perto de 2", perMonth)
	}
}

// Sem evento anterior, ou com o anterior há muito tempo, pode começar já.
func TestNextEarliest(t *testing.T) {
	now := time.Date(2026, 10, 1, 12, 0, 0, 0, time.UTC)
	if got := nextEarliest(now, nil); !got.Equal(now) {
		t.Errorf("sem anterior = %s", got)
	}
	old := Event{EndsAt: now.AddDate(0, -2, 0)}
	if got := nextEarliest(now, &old); !got.Equal(now) {
		t.Errorf("anterior antigo = %s", got)
	}
	recent := Event{EndsAt: now.Add(-24 * time.Hour)}
	if got := nextEarliest(now, &recent); !got.Equal(recent.EndsAt.Add(minGap)) {
		t.Errorf("anterior recente = %s", got)
	}
}

func TestMaxDuration(t *testing.T) {
	if got := maxDuration(KindWeekend, false); got != 48*time.Hour {
		t.Errorf("weekend sorteado = %s, quero 48h", got)
	}
	if got := maxDuration(KindWeekend, true); got != 7*24*time.Hour {
		t.Errorf("weekend manual = %s, quero 7d", got)
	}
	if got := maxDuration(KindMaratona, false); got != 24*time.Hour {
		t.Errorf("maratona sorteada = %s, quero 24h", got)
	}
	if got := maxDuration(KindHappyHour, true); got != 7*24*time.Hour {
		t.Errorf("happy_hour manual = %s, quero 7d", got)
	}
}

func TestOverlaps(t *testing.T) {
	base := time.Date(2026, 10, 8, 10, 0, 0, 0, time.UTC)
	a := Event{StartsAt: base, EndsAt: base.Add(2 * time.Hour)}
	encostado := Event{StartsAt: base.Add(2 * time.Hour), EndsAt: base.Add(4 * time.Hour)}
	if overlaps(a, encostado) || overlaps(encostado, a) {
		t.Error("janelas encostadas não devem colidir")
	}
	parcial := Event{StartsAt: base.Add(time.Hour), EndsAt: base.Add(3 * time.Hour)}
	if !overlaps(a, parcial) || !overlaps(parcial, a) {
		t.Error("sobreposição parcial deve colidir")
	}
	contido := Event{StartsAt: base.Add(30 * time.Minute), EndsAt: base.Add(90 * time.Minute)}
	if !overlaps(a, contido) || !overlaps(contido, a) {
		t.Error("janela contida deve colidir")
	}
}

func TestDrawAvoidingPulaExistentes(t *testing.T) {
	loc := saoPaulo()
	earliest := time.Date(2026, 10, 8, 0, 0, 0, 0, loc)
	existing := []Event{
		{ID: 1, Kind: KindHappyHour, StartsAt: time.Date(2026, 10, 8, 19, 0, 0, 0, loc), EndsAt: time.Date(2026, 10, 8, 22, 0, 0, 0, loc), Manual: true},
	}
	ev := DrawAvoiding(&fixedRNG{vals: []int{kindIndex(KindMaratona), 0}}, earliest, loc, existing)
	want := time.Date(2026, 10, 9, 0, 0, 0, 0, loc)
	if !ev.StartsAt.Equal(want) {
		t.Errorf("DrawAvoiding = %s, quero %s", ev.StartsAt, want)
	}
}
