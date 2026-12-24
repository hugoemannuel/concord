package retrospectiva

import (
	"slices"
	"sort"
)

const (
	// minCompared: com menos gente que isso a posição não quer dizer nada.
	minCompared = 10
	// worstPercent: só entra a posição que elogia.
	worstPercent = 50
	maxRanks     = 2
)

// distribution: os números de todo mundo que fez pelo menos um, em ordem.
type distribution []int64

func newDistribution(values []int64) distribution {
	d := slices.Clone(values)
	slices.Sort(d)
	return d
}

// topPercent: "entre os X% que mais", arredondado para cima. false se não
// elogia, se a pessoa não tem número ou se há pouca gente para comparar.
func (d distribution) topPercent(value int64) (int, bool) {
	if value <= 0 || len(d) < minCompared {
		return 0, false
	}
	above := len(d) - sort.Search(len(d), func(i int) bool { return d[i] > value })
	percent := ((above+1)*100 + len(d) - 1) / len(d)
	if percent > worstPercent {
		return 0, false
	}
	return percent, true
}

// ranksFor: as melhores posições da pessoa, da melhor para a pior.
func ranksFor(dist map[string]distribution, values map[string]int64) []Rank {
	ranks := []Rank{}
	for _, metric := range []string{MetricMessages, MetricVoice, MetricReactions} {
		if p, ok := dist[metric].topPercent(values[metric]); ok {
			ranks = append(ranks, Rank{Metric: metric, Percent: p})
		}
	}
	slices.SortStableFunc(ranks, func(a, b Rank) int { return a.Percent - b.Percent })
	return ranks[:min(len(ranks), maxRanks)]
}
