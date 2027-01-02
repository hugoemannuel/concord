package liveobs

import (
	"cmp"
	"slices"
	"strconv"
	"strings"
)

// O filtro do painel por app e versão: uma média de tudo mistura o Android, o navegador
// e dezenas de versões, e não diz se a última melhorou. Puro.

// AppFilter: vazio = todos.
type AppFilter struct {
	Target  string
	Version string
}

func (f AppFilter) keeps(s SessionStats) bool {
	return (f.Target == "" || s.Target == f.Target) && (f.Version == "" || s.AppVersion == f.Version)
}

func (f AppFilter) apply(sessions []SessionStats) []SessionStats {
	if f == (AppFilter{}) {
		return sessions
	}
	return slices.DeleteFunc(slices.Clone(sessions), func(s SessionStats) bool { return !f.keeps(s) })
}

// AppCount: um app numa versão e quantas pessoas a usaram no período.
type AppCount struct {
	Target  string `json:"target"`
	Version string `json:"version"`
	People  int    `json:"people"`
}

// appCounts: os apps e versões do período, da versão mais nova para a mais velha.
func appCounts(sessions []SessionStats) []AppCount {
	people := map[AppCount]map[string]bool{}
	for _, s := range sessions {
		key := AppCount{Target: s.Target, Version: s.AppVersion}
		if people[key] == nil {
			people[key] = map[string]bool{}
		}
		people[key][s.UserID] = true
	}
	out := []AppCount{}
	for key, who := range people {
		key.People = len(who)
		out = append(out, key)
	}
	slices.SortFunc(out, func(a, b AppCount) int {
		return cmp.Or(cmp.Compare(a.Target, b.Target), compareVersions(b.Version, a.Version))
	})
	return out
}

// compareVersions: 0.8.34 é mais nova que 0.8.4 (em ordem de texto, não).
func compareVersions(a, b string) int {
	x, y := versionParts(a), versionParts(b)
	return cmp.Or(slices.Compare(x, y), cmp.Compare(a, b))
}

func versionParts(v string) []int {
	var out []int
	for _, part := range strings.Split(v, ".") {
		n, err := strconv.Atoi(part)
		if err != nil {
			break
		}
		out = append(out, n)
	}
	return out
}

func countPeople(sessions []SessionStats) int {
	seen := map[string]bool{}
	for _, s := range sessions {
		seen[s.UserID] = true
	}
	return len(seen)
}
