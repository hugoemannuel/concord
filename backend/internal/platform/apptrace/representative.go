package apptrace

import (
	"cmp"
	"math"
	"net/http"
	"slices"
)

// RepresentativeTrace é um trace salvo por balde (fast, typical ou slow).
type RepresentativeTrace struct {
	Bucket string
	Summary
}

type traceSlot struct {
	fast    *Summary
	typical *Summary
	slow    *Summary
}

// storeRepresentative guarda, por rota, o pedido mais rápido, o mais lento e o
// mais perto da mediana do minuto. Só copia o pedido que fica guardado.
func (r *Recorder) storeRepresentative(key routeKey, s Summary, medianMs float64) {
	slot := r.traces[key]
	if slot == nil {
		slot = &traceSlot{}
		r.traces[key] = slot
	}
	isFast := slot.fast == nil || s.TotalMs < slot.fast.TotalMs
	isSlow := slot.slow == nil || s.TotalMs > slot.slow.TotalMs
	isTypical := slot.typical == nil || closerTo(medianMs, s.TotalMs, slot.typical.TotalMs)
	if !isFast && !isSlow && !isTypical {
		return
	}
	kept := new(Summary)
	*kept = s
	if isFast {
		slot.fast = kept
	}
	if isSlow {
		slot.slow = kept
	}
	if isTypical {
		slot.typical = kept
	}
}

func closerTo(target, candidate, current float64) bool {
	return math.Abs(candidate-target) < math.Abs(current-target)
}

// TakeTraces devolve até limit traces representativos e limpa o buffer. Pedido
// que falhou entra na frente; depois, os mais lentos.
func (r *Recorder) TakeTraces(limit int) []RepresentativeTrace {
	r.mu.Lock()
	slotMap := r.traces
	r.traces = map[routeKey]*traceSlot{}
	r.mu.Unlock()

	out := collectSlots(slotMap)
	slices.SortFunc(out, func(a, b RepresentativeTrace) int {
		return cmp.Or(cmp.Compare(failureRank(b), failureRank(a)), cmp.Compare(b.TotalMs, a.TotalMs), cmp.Compare(a.Route, b.Route))
	})
	return out[:min(limit, len(out))]
}

func failureRank(tr RepresentativeTrace) int {
	if tr.Status >= http.StatusInternalServerError {
		return 1
	}
	return 0
}

func collectSlots(slotMap map[routeKey]*traceSlot) []RepresentativeTrace {
	out := make([]RepresentativeTrace, 0, len(slotMap)*3)
	for _, slot := range slotMap {
		out = append(out, RepresentativeTrace{Bucket: "slow", Summary: *slot.slow})
		if slot.typical != slot.slow && slot.typical != slot.fast {
			out = append(out, RepresentativeTrace{Bucket: "typical", Summary: *slot.typical})
		}
		if slot.fast != slot.slow {
			out = append(out, RepresentativeTrace{Bucket: "fast", Summary: *slot.fast})
		}
	}
	return out
}
