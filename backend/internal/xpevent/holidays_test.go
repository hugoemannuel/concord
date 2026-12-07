package xpevent

import (
	"testing"
	"time"
)

// Páscoa de anos conferidos no calendário (Meeus/Jones/Butcher).
func TestEaster(t *testing.T) {
	casos := map[int]string{
		2024: "2024-03-31",
		2025: "2025-04-20",
		2026: "2026-04-05",
		2027: "2027-03-28",
		2038: "2038-04-25",
	}
	for year, want := range casos {
		if got := easter(year).Format(time.DateOnly); got != want {
			t.Errorf("Páscoa de %d = %s, quero %s", year, got, want)
		}
	}
}

// Os móveis de 2026 saem da Páscoa (5/4): Carnaval 16 e 17/2, Sexta-feira
// Santa 3/4 e Corpus Christi 4/6. Os fixos entram todos.
func TestHolidays2026(t *testing.T) {
	got := map[string]string{}
	for _, h := range holidays(2026) {
		got[h.date.Format(time.DateOnly)] = h.name
	}
	want := []string{
		"2026-01-01", "2026-02-16", "2026-02-17", "2026-04-03", "2026-04-21",
		"2026-05-01", "2026-06-04", "2026-09-07", "2026-10-12", "2026-11-02",
		"2026-11-15", "2026-11-20", "2026-12-25",
	}
	if len(got) != len(want) {
		t.Fatalf("feriados = %d, quero %d: %v", len(got), len(want), got)
	}
	for _, d := range want {
		if got[d] == "" {
			t.Errorf("faltou o feriado de %s", d)
		}
	}
}

// O feriado vale o dia inteiro no horário de Brasília: 25/12 às 23h59 de
// Brasília (02h59 UTC do dia 26) ainda é Natal; 00h00 do dia 26 não é.
func TestHolidayEventNoFusoDeBrasilia(t *testing.T) {
	loc := saoPaulo()
	natal := time.Date(2026, 12, 25, 23, 59, 0, 0, loc)
	ev, ok := holidayEvent(natal.UTC(), loc)
	if !ok {
		t.Fatal("25/12 às 23h59 deveria ser feriado")
	}
	if ev.Kind != KindFeriado || ev.Percent != 300 || ev.Holiday != "Natal" {
		t.Errorf("evento = %+v", ev)
	}
	if !ev.StartsAt.Equal(time.Date(2026, 12, 25, 0, 0, 0, 0, loc)) || !ev.EndsAt.Equal(time.Date(2026, 12, 26, 0, 0, 0, 0, loc)) {
		t.Errorf("janela = %s – %s", ev.StartsAt, ev.EndsAt)
	}
	if _, ok := holidayEvent(time.Date(2026, 12, 26, 0, 0, 0, 0, loc), loc); ok {
		t.Error("26/12 não é feriado")
	}
}
