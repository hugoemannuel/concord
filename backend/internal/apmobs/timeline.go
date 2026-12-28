package apmobs

import "time"

// binOrigin alinha os pontos (o mesmo do date_bin nas consultas).
var binOrigin = time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)

var binSQL = binOf("window_at")

// binOf: o começo do ponto do gráfico em que o instante cai ($3 = segundos do ponto).
func binOf(expr string) string {
	return `date_bin(make_interval(secs => $3::double precision), ` + expr + `, timestamptz '2026-01-01 00:00:00Z')`
}

func binStart(t time.Time, bucket time.Duration) time.Time {
	return binOrigin.Add(floorDiv(t.Sub(binOrigin), bucket) * bucket)
}

func floorDiv(d, step time.Duration) time.Duration {
	q := d / step
	if d%step < 0 {
		q--
	}
	return q
}

// axis são todos os pontos de [from, to), com ou sem dado.
func axis(from, to time.Time, bucket time.Duration) []time.Time {
	var out []time.Time
	for at := binStart(from, bucket); at.Before(to); at = at.Add(bucket) {
		out = append(out, at)
	}
	return out
}

func timelineByAt(rows []timelineRow) map[int64]timelineRow {
	byAt := make(map[int64]timelineRow, len(rows))
	for _, r := range rows {
		byAt[r.at.Unix()] = r
	}
	return byAt
}

// fillTimeline completa o eixo: ponto sem linha nenhuma fica com zero minutos
// medidos, para a tela não confundir "sem medição" com "nenhum pedido".
func fillTimeline(from, to time.Time, bucket time.Duration, rows []timelineRow) []TimelinePoint {
	byAt := timelineByAt(rows)
	times := axis(from, to, bucket)
	out := make([]TimelinePoint, 0, len(times))
	for _, at := range times {
		row := byAt[at.Unix()]
		row.at = at
		out = append(out, row.point())
	}
	return out
}

// fillRoute completa o eixo de uma rota só: os minutos medidos vêm do servidor
// inteiro (a rota sem pedido não tem linha, mas a medição existiu).
func fillRoute(measured []TimelinePoint, rows []timelineRow) []TimelinePoint {
	byAt := timelineByAt(rows)
	out := make([]TimelinePoint, 0, len(measured))
	for _, m := range measured {
		row := byAt[m.At.Unix()]
		row.at = m.At
		row.minutes = int(m.Minutes)
		out = append(out, row.point())
	}
	return out
}
