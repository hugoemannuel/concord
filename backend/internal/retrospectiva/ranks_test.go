package retrospectiva

import (
	"reflect"
	"testing"
)

func TestPosicaoSoQuandoElogia(t *testing.T) {
	// 20 pessoas com 1, 2, ..., 20.
	var vals []int64
	for v := int64(1); v <= 20; v++ {
		vals = append(vals, v)
	}
	for _, tc := range []struct {
		name  string
		vals  []int64
		value int64
		want  int
		ok    bool
	}{
		{"primeira", vals, 20, 5, true},
		{"segunda", vals, 19, 10, true},
		{"no meio", vals, 11, 50, true},
		{"abaixo da metade não entra", vals, 10, 0, false},
		{"zero não entra", vals, 0, 0, false},
		{"pouca gente para comparar", vals[:9], 9, 0, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			got, ok := newDistribution(tc.vals).topPercent(tc.value)
			if got != tc.want || ok != tc.ok {
				t.Errorf("topPercent(%d) = %d, %v; quer %d, %v", tc.value, got, ok, tc.want, tc.ok)
			}
		})
	}
}

// Empate não rebaixa: todos com o mesmo número têm a melhor posição dele.
func TestPosicaoComEmpate(t *testing.T) {
	d := newDistribution([]int64{5, 5, 5, 5, 5, 5, 5, 5, 5, 5})
	if got, ok := d.topPercent(5); !ok || got != 10 {
		t.Errorf("topPercent = %d, %v; quer 10, true", got, ok)
	}
}

func TestRanksFicamComAsDuasMelhores(t *testing.T) {
	dist := map[string]distribution{}
	for _, m := range []string{MetricMessages, MetricVoice, MetricReactions} {
		var vals []int64
		for v := int64(1); v <= 100; v++ {
			vals = append(vals, v)
		}
		dist[m] = newDistribution(vals)
	}
	got := ranksFor(dist, map[string]int64{MetricMessages: 60, MetricVoice: 98, MetricReactions: 80})
	want := []Rank{{MetricVoice, 3}, {MetricReactions, 21}}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("ranks = %+v, quer %+v", got, want)
	}
}
