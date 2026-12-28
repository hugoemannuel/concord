package apptrace

import "testing"

func TestHistogramObserveAndQuantile(t *testing.T) {
	h := NewHistogram(Bounds)
	if h.Quantile(0.5) != 0 {
		t.Fatalf("esperava 0 em histograma vazio")
	}
	h.Observe(-2)
	h.Observe(5)
	h.Observe(50)
	h.Observe(200)
	h.Observe(50000)

	if h.Count() != 5 || h.Max() != 50000 {
		t.Fatalf("count=%d max=%v", h.Count(), h.Max())
	}
	if p50 := h.Quantile(0.5); p50 <= 0 || p50 > 50 {
		t.Fatalf("p50 fora do esperado: %v", p50)
	}
	if p95 := h.Quantile(0.95); p95 != 50000 {
		t.Fatalf("p95 = %v, want 50000", p95)
	}
	if len(h.Counts()) != len(Bounds)+1 {
		t.Fatalf("len(counts) = %d", len(h.Counts()))
	}
	h.Reset()
	if h.Count() != 0 || h.Max() != 0 || h.TotalMs() != 0 {
		t.Fatalf("histograma nao zerou")
	}
}

func TestMergeCountsAndQuantileWithoutMax(t *testing.T) {
	merged := MergeCounts(nil, []int64{1, 2, 3})
	merged = MergeCounts(merged, []int64{4, 0, 1})
	if merged[0] != 5 || merged[1] != 2 || merged[2] != 4 {
		t.Fatalf("merged inesperado: %v", merged)
	}
	est := QuantileFromCounts([]int64{1, 1}, []float64{10}, 0, 0.5)
	if est != 10 {
		t.Fatalf("est = %v, want 10", est)
	}
}
