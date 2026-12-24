package botrules

import (
	"testing"
	"time"
)

func TestProximoHorario(t *testing.T) {
	// Quinta, 24/12/2026, 10:00 em Brasília.
	now := time.Date(2026, 12, 24, 13, 0, 0, 0, time.UTC)
	for _, tt := range []struct {
		name string
		t    Trigger
		want string
	}{
		{"de meia em meia hora", Trigger{EveryMinutes: 30}, "2026-12-24 10:30"},
		{"ainda hoje", Trigger{DailyAt: "18:05"}, "2026-12-24 18:05"},
		{"já passou", Trigger{DailyAt: "09:00"}, "2026-12-25 09:00"},
		{"agora mesmo fica para amanhã", Trigger{DailyAt: "10:00"}, "2026-12-25 10:00"},
		{"toda quinta, hoje", Trigger{DailyAt: "18:00", Weekdays: []int{4}}, "2026-12-24 18:00"},
		{"toda quinta, a outra", Trigger{DailyAt: "09:00", Weekdays: []int{4}}, "2026-12-31 09:00"},
		{"domingo e segunda", Trigger{DailyAt: "00:00", Weekdays: []int{0, 1}}, "2026-12-27 00:00"},
	} {
		tt.t.Type = OnSchedule
		if got := nextRun(tt.t, now).In(brasilia).Format("2006-01-02 15:04"); got != tt.want {
			t.Errorf("%s: %s; quero %s", tt.name, got, tt.want)
		}
	}
	if nextRun(Trigger{Type: OnMessage}, now) != nil {
		t.Error("só a de horário tem próxima vez")
	}
	if !tooLate(Trigger{DailyAt: "09:00"}, now.Add(-time.Hour), now) || tooLate(Trigger{EveryMinutes: 5}, now.Add(-time.Hour), now) || tooLate(Trigger{DailyAt: "09:00"}, now.Add(-time.Minute), now) {
		t.Error("atraso")
	}
}
