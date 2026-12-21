package serverstats

import (
	"math"
	"time"
)

// dayRow é um dia fechado de um servidor (server_stats_days).
type dayRow struct {
	Day          time.Time
	Members      *int
	Joins        int
	Leaves       int
	Messages     int
	Active       int
	VoiceSeconds int64
}

// hourUse: a soma, dia a dia, de quantas pessoas participaram naquela hora.
type hourUse struct {
	Hour, People int
}

// reportData é o que o banco devolve para montar a tela.
type reportData struct {
	Members   int
	Days      []dayRow
	Channels  []ChannelUse
	Hours     []hourUse
	Newcomers *Newcomers
}

// span é um período fechado de dias [From, To].
type span struct {
	From, To time.Time
}

// window são os períodos de um pedido.
type window struct {
	Days              int
	Current, Previous span
	// Created: o dia em que o servidor foi criado.
	Created time.Time
	// Since: desde quando voz, entradas e saídas contam neste servidor.
	Since time.Time
	// Counted: o primeiro dia contado inteiro (o dia em que a contagem começou
	// ficou pela metade).
	Counted time.Time
	// Filled: até onde o passado já foi preenchido.
	Filled time.Time
	// Joined: os dias de entrada avaliados em Newcomers.
	Joined span
}

// newWindow: os `days` dias que terminam no último fechado e os de antes deles.
func newWindow(days int, st state, created time.Time) window {
	to := st.ClosedThrough
	from := addDays(to, 1-days)
	w := window{
		Days:     days,
		Current:  span{from, to},
		Previous: span{addDays(from, -days), addDays(from, -1)},
		Created:  created,
		Since:    latest(st.Since, created),
		Counted:  latest(addDays(st.Since, 1), created),
		Filled:   latest(st.FilledFrom, created),
	}
	w.Joined = span{latest(addDays(from, -returnTo), w.Counted), addDays(to, -returnTo)}
	return w
}

// comparable: o período anterior inteiro foi contado desde `start`.
func (w window) comparable(start time.Time) bool {
	return !w.Previous.From.Before(start)
}

// sums são os totais de um período.
type sums struct {
	joins, leaves, messages, active int
	voice                           int64
	members                         *int
}

func sumDays(rows []dayRow, s span) sums {
	var t sums
	for _, r := range rows {
		if r.Day.Before(s.From) || r.Day.After(s.To) {
			continue
		}
		t.joins += r.Joins
		t.leaves += r.Leaves
		t.messages += r.Messages
		t.active += r.Active
		t.voice += r.VoiceSeconds
		if r.Day.Equal(s.To) {
			t.members = r.Members
		}
	}
	return t
}

func buildReport(w window, d reportData) Report {
	now, before := sumDays(d.Days, w.Current), sumDays(d.Days, w.Previous)
	// O servidor pode ser mais novo que o período: a média é dos dias que ele teve.
	lived := max(1, daysBetween(latest(w.Current.From, w.Created), w.Current.To)+1)
	counted := w.comparable(w.Counted)
	total := func(value, previous float64, ok bool) Total {
		if !ok {
			return Total{Value: value}
		}
		return Total{Value: value, Previous: &previous}
	}
	r := Report{
		Days: w.Days, From: day(w.Current.From), To: day(w.Current.To), Since: day(w.Since), MinPeople: MinPeople,
		Members:      Total{Value: float64(d.Members)},
		Joins:        total(float64(now.joins), float64(before.joins), counted),
		Leaves:       total(float64(now.leaves), float64(before.leaves), counted),
		VoiceSeconds: total(float64(now.voice), float64(before.voice), counted),
		Active:       total(average(now.active, lived), average(before.active, w.Days), counted),
		Messages:     total(float64(now.messages), float64(before.messages), w.comparable(w.Filled)),
		Series:       series(w, d.Days),
		Channels:     d.Channels,
		Hours:        hours(d.Hours, lived),
		Newcomers:    d.Newcomers,
	}
	if before.members != nil {
		previous := float64(*before.members)
		r.Members.Previous = &previous
	}
	return r
}

// series: um ponto por dia, com zero nos dias sem nada; começa quando o
// servidor foi criado.
func series(w window, rows []dayRow) []DayPoint {
	byDay := make(map[time.Time]dayRow, len(rows))
	for _, r := range rows {
		byDay[r.Day.UTC()] = r
	}
	out := []DayPoint{}
	for d := latest(w.Current.From, w.Created); !d.After(w.Current.To); d = addDays(d, 1) {
		r := byDay[d.UTC()]
		p := DayPoint{Day: day(d), Messages: r.Messages, Active: r.Active, Joins: r.Joins}
		if !d.Before(w.Since) {
			p.Leaves, p.VoiceSeconds = &r.Leaves, &r.VoiceSeconds
		}
		out = append(out, p)
	}
	return out
}

func hours(uses []hourUse, days int) []*float64 {
	out := make([]*float64, 24)
	for _, u := range uses {
		// Sem arredondar: a tela compara as horas para achar a de mais movimento.
		avg := float64(u.People) / float64(days)
		out[u.Hour] = &avg
	}
	return out
}

// average com uma casa decimal.
func average(sum, n int) float64 {
	return math.Round(float64(sum)/float64(n)*10) / 10
}

// tens: a porcentagem, de 10 em 10.
func tens(part, whole int) int {
	return int(math.Round(float64(min(part, whole))/float64(whole)*10)) * 10
}

func day(t time.Time) string { return t.Format(time.DateOnly) }
