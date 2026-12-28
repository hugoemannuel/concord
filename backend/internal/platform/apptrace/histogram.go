package apptrace

import "math"

// Bounds são os mesmos 14 limites de balde do httpmetrics (15 baldes no total).
var Bounds = []float64{1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 30000}

// RenderBounds são os 11 limites de balde para tempos de render React (12 baldes).
var RenderBounds = []float64{1, 2, 4, 8, 16, 33, 50, 100, 200, 500, 1000}

// Histogram acumula durações em baldes fixos (não é concorrente).
type Histogram struct {
	bounds  []float64
	counts  []int64
	count   int64
	totalMs float64
	maxMs   float64
}

// NewHistogram cria um histograma com os limites informados.
func NewHistogram(bounds []float64) *Histogram {
	return &Histogram{
		bounds: bounds,
		counts: make([]int64, len(bounds)+1),
	}
}

// Observe registra uma duração em milissegundos.
func (h *Histogram) Observe(ms float64) {
	if ms < 0 {
		ms = 0
	}
	h.counts[BucketOf(ms, h.bounds)]++
	h.count++
	h.totalMs += ms
	h.maxMs = math.Max(h.maxMs, ms)
}

// Counts devolve uma cópia da contagem por balde.
func (h *Histogram) Counts() []int64 {
	out := make([]int64, len(h.counts))
	copy(out, h.counts)
	return out
}

// Count devolve o número total de amostras.
func (h *Histogram) Count() int64 { return h.count }

// TotalMs devolve a soma das durações em ms.
func (h *Histogram) TotalMs() float64 { return h.totalMs }

// Max devolve o maior valor observado em ms.
func (h *Histogram) Max() float64 { return h.maxMs }

// Quantile estima o quantil q (0..1) por interpolação linear dentro do balde.
func (h *Histogram) Quantile(q float64) float64 {
	return QuantileFromCounts(h.counts, h.bounds, h.maxMs, q)
}

// Reset zera o histograma mantendo a capacidade dos baldes.
func (h *Histogram) Reset() {
	clear(h.counts)
	h.count = 0
	h.totalMs = 0
	h.maxMs = 0
}

// BucketOf devolve o índice do balde para um valor em ms.
func BucketOf(ms float64, bounds []float64) int {
	for i, b := range bounds {
		if ms <= b {
			return i
		}
	}
	return len(bounds)
}

// MergeCounts soma src em dst elemento a elemento.
func MergeCounts(dst, src []int64) []int64 {
	if len(dst) < len(src) {
		grown := make([]int64, len(src))
		copy(grown, dst)
		dst = grown
	}
	for i, v := range src {
		dst[i] += v
	}
	return dst
}

// QuantileFromCounts estima o quantil q a partir de baldes agregados.
func QuantileFromCounts(counts []int64, bounds []float64, maxMs, q float64) float64 {
	var total int64
	for _, n := range counts {
		total += n
	}
	if total == 0 {
		return 0
	}
	target := q * float64(total)
	var before float64
	for i, n := range counts {
		inBucket := float64(n)
		if n == 0 || before+inBucket < target {
			before += inBucket
			continue
		}
		if i < len(bounds) {
			low := lowerBound(i, bounds)
			est := low + (bounds[i]-low)*(target-before)/inBucket
			if maxMs > 0 {
				return math.Min(maxMs, est)
			}
			return est
		}
		return maxMs
	}
	return maxMs
}

func lowerBound(i int, bounds []float64) float64 {
	if i == 0 {
		return 0
	}
	return bounds[i-1]
}
