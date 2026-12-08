package xpevent

import "time"

const (
	// minGap: intervalo mínimo entre o fim de um evento sorteado e o começo
	// do próximo.
	minGap = 10 * 24 * time.Hour
	// spreadHours: o sorteio cai até 10 dias depois do mínimo. Com a média de
	// 15 dias entre eventos, dá uns 2 por mês.
	spreadHours = 10 * 24
	// maxTries: dias que o sorteio anda procurando um sem feriado.
	maxTries = 60
)

// RNG é o gerador do sorteio (*rand.Rand de math/rand/v2; os testes fixam).
type RNG interface {
	IntN(n int) int
}

// nextEarliest: o primeiro instante em que o próximo evento sorteado pode
// começar, dado o último sorteado (nil = nenhum ainda).
func nextEarliest(now time.Time, last *Event) time.Time {
	if last == nil {
		return now
	}
	if min := last.EndsAt.Add(minGap); min.After(now) {
		return min
	}
	return now
}

// Draw sorteia o próximo evento aleatório: o tipo, o dia (até 10 dias depois
// de earliest) e a janela do tipo nesse dia. Janela que começaria antes de
// earliest ou que toca um feriado anda um dia.
func Draw(r RNG, earliest time.Time, loc *time.Location) Event {
	kind := randomKinds[r.IntN(len(randomKinds))]
	day := startOfDay(earliest.Add(time.Duration(r.IntN(spreadHours))*time.Hour), loc)
	var ev Event
	for i := 0; i < maxTries; i++ {
		ev = window(kind, day, r)
		if !ev.StartsAt.Before(earliest) && !touchesHoliday(ev, loc) {
			return ev
		}
		day = day.AddDate(0, 0, 1)
	}
	return ev
}

// window: a janela do tipo no dia (meia-noite em loc).
func window(kind Kind, day time.Time, r RNG) Event {
	switch kind {
	case KindWeekend:
		for day.Weekday() != time.Saturday {
			day = day.AddDate(0, 0, 1)
		}
		return newEvent(kind, day, day.AddDate(0, 0, 2))
	case KindHappyHour:
		return newEvent(kind, day.Add(19*time.Hour), day.Add(22*time.Hour))
	case KindMadrugada:
		return newEvent(kind, day, day.Add(4*time.Hour))
	case KindSurpresa:
		return surprise(day, r)
	default: // KindMaratona
		return newEvent(kind, day, day.AddDate(0, 0, 1))
	}
}

// surprise: começa entre 8h e 23h45 (de 15 em 15 min) e dura de 30 min a 2 h.
func surprise(day time.Time, r RNG) Event {
	start := day.Add(8*time.Hour + time.Duration(r.IntN(64))*15*time.Minute)
	duration := time.Duration(1+r.IntN(4)) * 30 * time.Minute
	return newEvent(KindSurpresa, start, start.Add(duration))
}

// touchesHoliday: algum dia da janela (em loc) é feriado.
func touchesHoliday(ev Event, loc *time.Location) bool {
	for d := startOfDay(ev.StartsAt, loc); d.Before(ev.EndsAt); d = d.AddDate(0, 0, 1) {
		if holidayOn(d, loc) != "" {
			return true
		}
	}
	return false
}
