package apmobs

import "testing"

func TestPopularityAndAgonyScores(t *testing.T) {
	if PopularityScore(0, 100) != 1 || PopularityScore(5, 100) != 1 || PopularityScore(15, 100) != 2 ||
		PopularityScore(30, 100) != 3 || PopularityScore(50, 100) != 4 || PopularityScore(90, 100) != 5 {
		t.Fatalf("PopularityScore inesperado")
	}
	if AgonyScore(0, 100, 10) != 1 || AgonyScore(5, 100, 10) != 1 || AgonyScore(15, 100, 100) != 2 ||
		AgonyScore(25, 100, 300) != 3 || AgonyScore(40, 100, 900) != 4 {
		t.Fatalf("AgonyScore inesperado")
	}
}

func TestBreakdownPercents(t *testing.T) {
	empty := BreakdownPercents(0, 0, 0)
	if empty.App != 100 || empty.DB != 0 || empty.Other != 0 {
		t.Fatalf("empty = %+v", empty)
	}
	p := BreakdownPercents(60, 39, 1)
	if p.App != 60 || p.DB != 39 || p.Other != 1 {
		t.Fatalf("p = %+v", p)
	}
	r := BreakdownPercents(1, 1, 1)
	if r.App+r.DB+r.Other != 100 {
		t.Fatalf("soma != 100: %+v", r)
	}
}

func TestBuildDistributionAndFilterTraces(t *testing.T) {
	bars := BuildDistribution([]int64{3, 5, 2}, []float64{10, 1500})
	if len(bars) != 3 || bars[0].Label != "10ms" || bars[1].Label != "1.5s" || bars[2].Label != "1.5s+" {
		t.Fatalf("bars inesperadas: %+v", bars)
	}
	traces := []StoredTrace{{TotalMs: 5}, {TotalMs: 50}, {TotalMs: 500}}
	if len(FilterTracesByRange(traces, 0, 0)) != 3 {
		t.Fatalf("sem filtro deve devolver todos")
	}
	got := FilterTracesByRange(traces, 10, 100)
	if len(got) != 1 || got[0].TotalMs != 50 {
		t.Fatalf("filtrado inesperado: %+v", got)
	}
}

func TestMemoSavedPercentAndParseRange(t *testing.T) {
	if MemoSavedPercent(50, 100) != 50 || MemoSavedPercent(120, 100) != 0 || MemoSavedPercent(10, 0) != 0 {
		t.Fatalf("MemoSavedPercent inesperado")
	}
	spec, err := ParseRange("")
	if err != nil || spec.Key != "6h" {
		t.Fatalf("default range inesperado: %+v %v", spec, err)
	}
	if _, err := ParseRange("99y"); err == nil {
		t.Fatalf("esperava erro para range invalido")
	}
}
