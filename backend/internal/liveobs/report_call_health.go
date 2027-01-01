package liveobs

import (
	"cmp"
	"slices"
)

// A voz por app e versão (docs/adr/0168): entrou rápido, caiu, soou ruim? É o que diz
// se a última versão piorou as chamadas e em qual app olhar primeiro. Puro.

const (
	// minVersionPeople: versão com menos gente que isso não diz nada (e aponta alguém).
	minVersionPeople = 5
	// maxVersionRows: as versões mais novas de cada app.
	maxVersionRows = 5
)

// CallHealthRow: as chamadas de um app (Version vazia = todas as versões dele).
type CallHealthRow struct {
	Target  string  `json:"target"`
	Version string  `json:"version"`
	People  int     `json:"people"`
	Calls   int     `json:"calls"`
	Hours   float64 `json:"hours"`
	// BadRatio: fração do tempo com a voz ruim (BadMinutes).
	BadRatio *float64 `json:"bad_ratio"`
	// ReconnectsPerHour e FailedRatio: quedas que voltaram, por hora de chamada, e a
	// fração das chamadas que não conectou ou caiu de vez.
	ReconnectsPerHour *float64 `json:"reconnects_per_hour"`
	FailedRatio       *float64 `json:"failed_ratio"`
	// Tempo para entrar: a mediana e o nono pior de cada dez.
	ConnectP50Ms *float64 `json:"connect_p50_ms"`
	ConnectP90Ms *float64 `json:"connect_p90_ms"`
}

type callGroup struct {
	people              map[string]bool
	calls, failed       int
	seconds, badMinutes float64
	reconnects          int64
	connects            []float64
}

func (g *callGroup) add(s SessionStats) {
	g.people[s.UserID] = true
	g.calls++
	if s.Failures > 0 {
		g.failed++
	}
	g.seconds += s.Seconds
	g.badMinutes += s.BadMinutes
	g.reconnects += s.Reconnects
	if s.ConnectMs != nil {
		g.connects = append(g.connects, *s.ConnectMs)
	}
}

func (g *callGroup) row(app AppFilter) CallHealthRow {
	hours := g.seconds / 3600
	return CallHealthRow{
		Target: app.Target, Version: app.Version, People: len(g.people), Calls: g.calls, Hours: hours,
		BadRatio: ratioOf(g.badMinutes*60, g.seconds), ReconnectsPerHour: ratioOf(float64(g.reconnects), hours),
		FailedRatio:  ratioOf(float64(g.failed), float64(g.calls)),
		ConnectP50Ms: percentile(g.connects, 0.5), ConnectP90Ms: percentile(g.connects, 0.9),
	}
}

// percentile: o valor na posição q (0–1) da lista ordenada; nil sem nenhum.
func percentile(values []float64, q float64) *float64 {
	if len(values) == 0 {
		return nil
	}
	sorted := slices.Sorted(slices.Values(values))
	v := sorted[int(q*float64(len(sorted)-1)+0.5)]
	return &v
}

// callHealth: cada app com o total dele e, embaixo, as versões mais novas com gente bastante.
func callHealth(sessions []SessionStats) []CallHealthRow {
	groups := map[AppFilter]*callGroup{}
	add := func(app AppFilter, s SessionStats) {
		if groups[app] == nil {
			groups[app] = &callGroup{people: map[string]bool{}}
		}
		groups[app].add(s)
	}
	for _, s := range sessions {
		if s.Kind != KindCall {
			continue
		}
		add(AppFilter{Target: s.Target}, s)
		if s.AppVersion != "" {
			add(AppFilter{Target: s.Target, Version: s.AppVersion}, s)
		}
	}
	rows := []CallHealthRow{}
	for app, g := range groups {
		if app.Version == "" || len(g.people) >= minVersionPeople {
			rows = append(rows, g.row(app))
		}
	}
	slices.SortFunc(rows, func(a, b CallHealthRow) int {
		return cmp.Or(cmp.Compare(a.Target, b.Target), totalFirst(a, b), compareVersions(b.Version, a.Version))
	})
	return newestVersions(rows)
}

func totalFirst(a, b CallHealthRow) int {
	switch {
	case a.Version == b.Version:
		return 0
	case a.Version == "":
		return -1
	case b.Version == "":
		return 1
	}
	return 0
}

// newestVersions: o total de cada app e até maxVersionRows versões (já em ordem).
func newestVersions(rows []CallHealthRow) []CallHealthRow {
	seen := map[string]int{}
	return slices.DeleteFunc(rows, func(r CallHealthRow) bool {
		if r.Version != "" {
			seen[r.Target]++
		}
		return seen[r.Target] > maxVersionRows
	})
}
