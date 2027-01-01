package apmobs

import (
	"cmp"
	"slices"

	"gin-quickstart/backend/internal/platform/apptrace"
)

// Tipos de aviso. O texto fica no app (features/apm/lib/attention.ts).
const (
	AttentionFailing     = "falhas"
	AttentionSlower      = "piorou"
	AttentionRepeated    = "repeticao"
	AttentionHeavyQuery  = "consulta"
	AttentionHeavyRoute  = "consumo"
	AttentionJankyScreen = "tela"

	severityHigh   = "alta"
	severityMedium = "media"
)

// AttentionItem é um ponto a olhar, com os números que o explicam.
type AttentionItem struct {
	Kind          string   `json:"kind"`
	Severity      string   `json:"severity"`
	Route         string   `json:"route,omitempty"`
	QueryID       string   `json:"query_id,omitempty"`
	QueryName     string   `json:"query_name,omitempty"`
	Screen        string   `json:"screen,omitempty"`
	Count         int      `json:"count"`
	Total         int      `json:"total"`
	Pct           float64  `json:"pct"`
	Ms            float64  `json:"ms"`
	PreviousMs    *float64 `json:"previous_ms,omitempty"`
	MaxPerRequest int      `json:"max_per_request,omitempty"`
}

// attentionInput é o que as regras olham.
type attentionInput struct {
	routes  []EndpointRow
	queries []QueryRow
	screens []RenderScreenRow
}

// buildAttention aplica as regras (limits.go) e devolve uma lista curta, o mais
// urgente primeiro.
func buildAttention(in attentionInput) []AttentionItem {
	in.routes = namedRoutes(in.routes)
	groups := [][]AttentionItem{
		pick(in.routes, failingRoute),
		pick(in.routes, slowerRoute),
		pick(in.routes, repeatedRoute),
		pick(in.queries, heavyQuery),
		pick(in.routes, heavyRouteRule(len(in.routes))),
		pick(in.screens, jankyScreen),
	}
	out := []AttentionItem{}
	for _, group := range groups {
		out = append(out, group...)
	}
	// Estável: dentro da mesma gravidade vale a ordem dos grupos acima.
	slices.SortStableFunc(out, func(a, b AttentionItem) int { return cmp.Compare(urgency(a), urgency(b)) })
	return out[:min(maxAttention, len(out))]
}

func urgency(item AttentionItem) int {
	if item.Severity == severityHigh {
		return 0
	}
	return 1
}

// pick aplica uma regra e fica com os maxPerKind mais fortes.
func pick[T any](rows []T, rule func(T) (AttentionItem, bool)) []AttentionItem {
	var out []AttentionItem
	for _, row := range rows {
		if item, ok := rule(row); ok {
			out = append(out, item)
		}
	}
	slices.SortStableFunc(out, func(a, b AttentionItem) int {
		return cmp.Or(cmp.Compare(urgency(a), urgency(b)), cmp.Compare(b.Pct, a.Pct))
	})
	return out[:min(maxPerKind, len(out))]
}

func severity(high bool) string {
	if high {
		return severityHigh
	}
	return severityMedium
}

func failingRoute(r EndpointRow) (AttentionItem, bool) {
	if r.Requests < failureMinRequests || r.Errors5xx < failureMinCount || r.ErrorPct < failurePct {
		return AttentionItem{}, false
	}
	return AttentionItem{
		Kind: AttentionFailing, Severity: severity(r.ErrorPct >= failureHighPct), Route: r.Route,
		Count: r.Errors5xx, Total: r.Requests, Pct: r.ErrorPct, Ms: r.ProblemMs,
	}, true
}

func slowerRoute(r EndpointRow) (AttentionItem, bool) {
	if r.PrevProblemMs == nil || min(r.Requests, r.PrevRequests) < slowerMinRequests {
		return AttentionItem{}, false
	}
	before := *r.PrevProblemMs
	if r.ProblemMs < slowerMinMs || r.ProblemMs-before < slowerMinGainMs || r.ProblemMs < before*slowerRatio {
		return AttentionItem{}, false
	}
	return AttentionItem{
		Kind: AttentionSlower, Severity: severity(r.ProblemMs >= before*slowerHighRatio), Route: r.Route,
		Total: r.Requests, Pct: ratio(r.ProblemMs-before, before) * 100, Ms: r.ProblemMs, PreviousMs: &before,
	}, true
}

func repeatedRoute(r EndpointRow) (AttentionItem, bool) {
	pct := float64(r.NPlusOnePct)
	dbMs := r.AvgMs * float64(r.DBSharePct) / 100
	if r.Requests < repeatMinRequests || pct < repeatPct || dbMs < repeatMinDBMs {
		return AttentionItem{}, false
	}
	return AttentionItem{
		Kind: AttentionRepeated, Severity: severity(pct >= repeatHighPct), Route: r.Route,
		Total: r.Requests, Pct: pct, Ms: dbMs, Count: int(r.AvgQueries + 0.5),
	}, true
}

// heavyRouteRule: sempre existe a rota que mais consome; só vira aviso quando
// ela domina um servidor com várias rotas em uso.
func heavyRouteRule(routes int) func(EndpointRow) (AttentionItem, bool) {
	return func(r EndpointRow) (AttentionItem, bool) {
		if routes < hogMinRoutes || r.Requests < hogMinRequests || r.TotalMs < hogMinTotalMs || r.TimeSharePct < hogTimeSharePct {
			return AttentionItem{}, false
		}
		return AttentionItem{
			Kind: AttentionHeavyRoute, Severity: severityMedium, Route: r.Route,
			Total: r.Requests, Pct: r.TimeSharePct, Ms: r.TotalMs,
		}, true
	}
}

func heavyQuery(q QueryRow) (AttentionItem, bool) {
	dominant := q.DBSharePct >= queryDBSharePct && q.TotalMs >= queryMinTotalMs
	if q.Calls < queryMinCalls || (!dominant && q.AvgMs < querySlowAvgMs) {
		return AttentionItem{}, false
	}
	return AttentionItem{
		Kind: AttentionHeavyQuery, Severity: severity(q.AvgMs >= querySlowHighMs), QueryID: q.ID, QueryName: q.Name,
		Route: firstOf(q.Routes), Count: q.Calls, Pct: q.DBSharePct, Ms: q.AvgMs, MaxPerRequest: q.MaxPerRequest,
	}, true
}

func firstOf(list []string) string {
	if len(list) == 0 {
		return ""
	}
	return list[0]
}

func jankyScreen(s RenderScreenRow) (AttentionItem, bool) {
	pct := percent(s.SlowRenders, s.Renders)
	if s.Renders < screenMinRenders || pct < screenSlowPct || s.ProblemMs < screenMinP95Ms {
		return AttentionItem{}, false
	}
	return AttentionItem{
		Kind: AttentionJankyScreen, Severity: severity(pct >= screenSlowHighPct), Screen: s.Screen,
		Count: s.SlowRenders, Total: s.Renders, Pct: pct, Ms: s.ProblemMs,
	}, true
}

// namedRoutes tira a soma das rotas que passaram do teto: não é uma rota para arrumar.
func namedRoutes(rows []EndpointRow) []EndpointRow {
	return slices.DeleteFunc(slices.Clone(rows), func(r EndpointRow) bool { return r.Route == apptrace.OtherRoutes })
}
