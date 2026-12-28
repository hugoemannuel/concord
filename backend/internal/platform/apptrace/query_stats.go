package apptrace

import (
	"cmp"
	"slices"
)

// maxQueryPairs: pares (consulta, rota) em memória entre duas gravações. O app
// tem bem menos; é a trava para SQL montado na hora não crescer sem fim.
const maxQueryPairs = 2000

// QueryStat é uma consulta usada por uma rota desde o TakeQueries anterior.
type QueryStat struct {
	Shape    *Shape
	Route    string
	Requests int
	Calls    int
	Errors   int
	// RepeatedRequests: pedidos em que ela se repetiu o bastante para ser N+1.
	RepeatedRequests int
	MaxPerRequest    int
	TotalMs          float64
	MaxMs            float64
}

type queryKey struct {
	id    uint64
	route string
}

type queryAcc struct {
	shape         *Shape
	requests      int
	calls         int
	errors        int
	repeated      int
	maxPerRequest int
	totalMs       float64
	maxMs         float64
}

// recordQueries soma as consultas de um pedido (com r.mu preso).
func (r *Recorder) recordQueries(route string, queries []queryTally) {
	for i := range queries {
		q := &queries[i]
		key := queryKey{id: q.shape.ID, route: route}
		acc := r.queries[key]
		if acc == nil {
			if len(r.queries) >= maxQueryPairs {
				continue
			}
			acc = &queryAcc{shape: q.shape}
			r.queries[key] = acc
		}
		acc.add(q)
	}
}

func (a *queryAcc) add(q *queryTally) {
	a.requests++
	a.calls += q.calls
	a.errors += q.errors
	a.maxPerRequest = max(a.maxPerRequest, q.loose)
	a.totalMs += q.totalMs
	a.maxMs = max(a.maxMs, q.maxMs)
	if q.repeated() {
		a.repeated++
	}
}

// TakeQueries devolve até limit pares (consulta, rota), os que gastaram mais
// tempo primeiro, e zera a janela.
func (r *Recorder) TakeQueries(limit int) []QueryStat {
	r.mu.Lock()
	accMap := r.queries
	r.queries = map[queryKey]*queryAcc{}
	r.mu.Unlock()

	out := make([]QueryStat, 0, len(accMap))
	for key, a := range accMap {
		out = append(out, QueryStat{
			Shape: a.shape, Route: key.route, Requests: a.requests, Calls: a.calls, Errors: a.errors,
			RepeatedRequests: a.repeated, MaxPerRequest: a.maxPerRequest, TotalMs: a.totalMs, MaxMs: a.maxMs,
		})
	}
	slices.SortFunc(out, func(a, b QueryStat) int {
		return cmp.Or(cmp.Compare(b.TotalMs, a.TotalMs), cmp.Compare(a.Route, b.Route), cmp.Compare(a.Shape.ID, b.Shape.ID))
	})
	return out[:min(limit, len(out))]
}
