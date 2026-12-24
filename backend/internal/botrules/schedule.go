package botrules

import (
	"slices"
	"strconv"
	"time"
)

// brasilia: o Brasil não tem mais horário de verão, então o fuso é fixo.
var brasilia = time.FixedZone("BRT", -3*60*60)

// nextRun é a próxima vez da regra de horário depois de now; nil nas outras.
func nextRun(t Trigger, now time.Time) *time.Time {
	switch {
	case t.Type != OnSchedule:
		return nil
	case t.EveryMinutes > 0:
		at := now.Add(time.Duration(t.EveryMinutes) * time.Minute)
		return &at
	}
	at := nextDaily(t, now.In(brasilia))
	return &at
}

func nextDaily(t Trigger, now time.Time) time.Time {
	hour, _ := strconv.Atoi(t.DailyAt[:2])
	minute, _ := strconv.Atoi(t.DailyAt[3:])
	at := time.Date(now.Year(), now.Month(), now.Day(), hour, minute, 0, 0, brasilia)
	for !at.After(now) || len(t.Weekdays) > 0 && !slices.Contains(t.Weekdays, int(at.Weekday())) {
		at = at.AddDate(0, 0, 1)
	}
	return at
}

// maxLate: a regra com hora marcada que atrasou mais que isso (o servidor ficou
// fora) espera a próxima vez: o lembrete das 9h não sai às 15h.
const maxLate = 15 * time.Minute

func tooLate(t Trigger, at, now time.Time) bool { return t.DailyAt != "" && now.Sub(at) > maxLate }
