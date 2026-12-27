package apmobs

import (
	"fmt"
	"math"
)

// PopularityScore converte o volume de requisições/renders em uma escala de 1..5 barras.
func PopularityScore(count, maxCount int) int {
	if count <= 0 || maxCount <= 0 {
		return 1
	}
	ratio := float64(count) / float64(maxCount)
	switch {
	case ratio >= 0.75:
		return 5
	case ratio >= 0.45:
		return 4
	case ratio >= 0.25:
		return 3
	case ratio >= 0.10:
		return 2
	default:
		return 1
	}
}

// AgonyScore combina participação no tempo total e latência p95 numa escala de 1..4.
func AgonyScore(totalMs, grandTotalMs, p95Ms float64) int {
	if totalMs <= 0 || grandTotalMs <= 0 {
		return 1
	}
	share := totalMs / grandTotalMs
	score := share*4 + math.Min(1, p95Ms/1000)
	switch {
	case score >= 1.8:
		return 4
	case score >= 1.1:
		return 3
	case score >= 0.5:
		return 2
	default:
		return 1
	}
}

// BreakdownPercents converte tempos (app, db, other) em percentuais inteiros que somam 100.
func BreakdownPercents(appMs, dbMs, otherMs float64) BreakdownPct {
	total := appMs + dbMs + otherMs
	if total <= 0 {
		return BreakdownPct{App: 100}
	}
	app := int(math.Round((appMs / total) * 100))
	db := int(math.Round((dbMs / total) * 100))
	other := 100 - app - db
	if other < 0 {
		if app >= db {
			app += other
		} else {
			db += other
		}
		other = 0
	}
	return BreakdownPct{App: app, DB: db, Other: other}
}

// BuildDistribution transforma contagens por balde em barras com rótulos legíveis.
func BuildDistribution(counts []int64, bounds []float64) []HistogramBar {
	bars := make([]HistogramBar, 0, len(bounds)+1)
	for i := 0; i <= len(bounds); i++ {
		minMs := 0.0
		if i > 0 {
			minMs = bounds[i-1]
		}
		maxMs := 0.0
		label := formatMsLabel(minMs) + "+"
		if i < len(bounds) {
			maxMs = bounds[i]
			label = formatMsLabel(maxMs)
		}
		var count int64
		if i < len(counts) {
			count = counts[i]
		}
		bars = append(bars, HistogramBar{
			Label: label,
			MinMs: minMs,
			MaxMs: maxMs,
			Count: count,
		})
	}
	return bars
}

func formatMsLabel(ms float64) string {
	if ms >= 1000 {
		v := ms / 1000
		if v == math.Trunc(v) {
			return fmt.Sprintf("%.0fs", v)
		}
		return fmt.Sprintf("%.1fs", v)
	}
	return fmt.Sprintf("%.0fms", ms)
}

// FilterTracesByRange filtra traces cujo tempo total está em [minMs, maxMs].
func FilterTracesByRange(traces []StoredTrace, minMs, maxMs float64) []StoredTrace {
	if minMs <= 0 && maxMs <= 0 {
		return traces
	}
	out := make([]StoredTrace, 0, len(traces))
	for _, tr := range traces {
		if minMs > 0 && tr.TotalMs < minMs {
			continue
		}
		if maxMs > 0 && tr.TotalMs > maxMs {
			continue
		}
		out = append(out, tr)
	}
	return out
}

// MemoSavedPercent estima o ganho percentual de memoização (base vs actual).
func MemoSavedPercent(actualTotalMs, baseTotalMs float64) int {
	if baseTotalMs <= 0 || actualTotalMs >= baseTotalMs {
		return 0
	}
	return int(math.Round(((baseTotalMs - actualTotalMs) / baseTotalMs) * 100))
}
