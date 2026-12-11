package xpevent

import (
	"log"
	"time"
	_ "time/tzdata" // fuso de Brasília também no Windows e em contêineres sem tzdata
)

// holiday é um feriado nacional num dia (meia-noite UTC, só a data importa).
type holiday struct {
	name string
	date time.Time
}

// fixedHolidays: feriados nacionais de data fixa (Lei 662/1949 e seguintes;
// Consciência Negra é nacional desde a Lei 14.759/2023).
var fixedHolidays = []struct {
	month time.Month
	day   int
	name  string
}{
	{time.January, 1, "Confraternização Universal"},
	{time.April, 21, "Tiradentes"},
	{time.May, 1, "Dia do Trabalho"},
	{time.September, 7, "Independência do Brasil"},
	{time.October, 12, "Nossa Senhora Aparecida"},
	{time.November, 2, "Finados"},
	{time.November, 15, "Proclamação da República"},
	{time.November, 20, "Consciência Negra"},
	{time.December, 25, "Natal"},
}

// movableHolidays: dias contados a partir da Páscoa.
var movableHolidays = []struct {
	offset int
	name   string
}{
	{-48, "Carnaval"},
	{-47, "Carnaval"},
	{-2, "Sexta-feira Santa"},
	{60, "Corpus Christi"},
}

// saoPaulo: o fuso de Brasília (UTC-3 fixo se o tzdata faltar).
func saoPaulo() *time.Location {
	loc, err := time.LoadLocation("America/Sao_Paulo")
	if err != nil {
		log.Printf("[xpevent] fuso America/Sao_Paulo indisponível, usando UTC-3: %v", err)
		return time.FixedZone("BRT", -3*60*60)
	}
	return loc
}

// easter: domingo de Páscoa (algoritmo de Meeus/Jones/Butcher, calendário
// gregoriano), à meia-noite UTC.
func easter(year int) time.Time {
	a := year % 19
	b, c := year/100, year%100
	d, e := b/4, b%4
	f := (b + 8) / 25
	g := (b - f + 1) / 3
	h := (19*a + b - d - g + 15) % 30
	i, k := c/4, c%4
	l := (32 + 2*e + 2*i - h - k) % 7
	m := (a + 11*h + 22*l) / 451
	month := (h + l - 7*m + 114) / 31
	day := (h+l-7*m+114)%31 + 1
	return time.Date(year, time.Month(month), day, 0, 0, 0, 0, time.UTC)
}

// holidays: os feriados nacionais do ano.
func holidays(year int) []holiday {
	out := make([]holiday, 0, len(fixedHolidays)+len(movableHolidays))
	for _, f := range fixedHolidays {
		out = append(out, holiday{f.name, time.Date(year, f.month, f.day, 0, 0, 0, 0, time.UTC)})
	}
	e := easter(year)
	for _, m := range movableHolidays {
		out = append(out, holiday{m.name, e.AddDate(0, 0, m.offset)})
	}
	return out
}

// holidayOn: o nome do feriado do dia de t no fuso loc ("" = dia comum).
func holidayOn(t time.Time, loc *time.Location) string {
	y, m, d := t.In(loc).Date()
	for _, h := range holidays(y) {
		if hm, hd := h.date.Month(), h.date.Day(); hm == m && hd == d {
			return h.name
		}
	}
	return ""
}

// holidayEvent: o Feriado Especial ativo em now (o dia inteiro em loc).
func holidayEvent(now time.Time, loc *time.Location) (Event, bool) {
	name := holidayOn(now, loc)
	if name == "" {
		return Event{}, false
	}
	start := startOfDay(now, loc)
	ev := newEvent(KindFeriado, start, start.AddDate(0, 0, 1))
	ev.Holiday = name
	return ev, true
}

// startOfDay: meia-noite do dia de t em loc.
func startOfDay(t time.Time, loc *time.Location) time.Time {
	y, m, d := t.In(loc).Date()
	return time.Date(y, m, d, 0, 0, 0, 0, loc)
}
