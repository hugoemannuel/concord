package apmobs

import "gin-quickstart/backend/internal/platform/apptrace"

// endpointRows monta as linhas da tabela: `before` é o período anterior por
// rota e `server`, o total do servidor (com as rotas que não estão na lista).
func endpointRows(rows []routeAggregate, before map[string]aggregate, server aggregate) []EndpointRow {
	maxRequests := 0
	for _, r := range rows {
		// A soma das demais rotas não é a rota mais usada.
		if r.route != apptrace.OtherRoutes {
			maxRequests = max(maxRequests, r.requests)
		}
	}
	out := make([]EndpointRow, 0, len(rows))
	for _, r := range rows {
		row := endpointRow(r.route, r.aggregate)
		row.RequestsPerMin = ratio(float64(r.requests), float64(server.minutes))
		row.TimeSharePct = ratio(r.totalMs, server.totalMs) * 100
		row.Popularity = PopularityScore(r.requests, maxRequests)
		row.Agony = AgonyScore(r.totalMs, server.totalMs, row.ProblemMs)
		if prev, ok := before[r.route]; ok {
			row.PrevRequests = prev.requests
			row.PrevProblemMs = comparableQuantile(r.requests, prev.requests, minComparableRequests, prev.quantile)
		}
		out = append(out, row)
	}
	return out
}

// comparableQuantile: o p95 de antes, só com amostra dos dois lados.
func comparableQuantile(now, before, minimum int, quantile func(float64) float64) *float64 {
	if min(now, before) < minimum {
		return nil
	}
	p95 := quantile(0.95)
	return &p95
}

func endpointRow(route string, a aggregate) EndpointRow {
	t := a.totals()
	return EndpointRow{
		Route: route, ResponseKind: legacyKind, Requests: t.Requests, Errors: a.errors,
		Errors5xx: t.Errors5xx, ErrorPct: t.ErrorPct,
		TypicalMs: t.P50Ms, ProblemMs: t.P95Ms, MaxMs: t.MaxMs, AvgMs: t.AvgMs, TotalMs: a.totalMs,
		AvgQueries: t.QueriesPerRequest, DBSharePct: t.DBSharePct,
		NPlusOnePct: int(t.NPlusOnePct), HasNPlusOne: a.nPlusOne > 0,
	}
}

func endpointDetail(route string, a aggregate) EndpointDetail {
	t := a.totals()
	return EndpointDetail{
		Route: route, ResponseKind: legacyKind, Requests: t.Requests, Errors: a.errors,
		AvgMs: t.AvgMs, P50Ms: t.P50Ms, P95Ms: t.P95Ms, MaxMs: t.MaxMs,
		Breakdown: a.breakdown(), Distribution: BuildDistribution(a.buckets, apptrace.Bounds), Current: t,
	}
}
