package apmobs

import (
	"context"
	"time"
)

// Queries: as consultas que mais gastaram tempo de banco no trecho.
func (r *Reports) Queries(ctx context.Context, w Window) (QueriesOverview, error) {
	server, err := r.server.ServerTotals(ctx, w.From, w.To)
	if err != nil {
		return QueriesOverview{}, err
	}
	rows, err := r.queryRows(ctx, w, server, "", maxQueryRows)
	if err != nil {
		return QueriesOverview{}, err
	}
	return QueriesOverview{WindowInfo: infoOf(w), DBTotalMs: server.dbMs, Queries: rows}, nil
}

// queryRows põe em cada consulta a fatia dela no tempo de banco de `whole` (o
// servidor ou uma rota).
func (r *Reports) queryRows(ctx context.Context, w Window, whole aggregate, route string, limit int) ([]QueryRow, error) {
	rows, err := list(r.queries.Queries(ctx, w.From, w.To, route, limit))
	if err != nil {
		return nil, err
	}
	for i := range rows {
		rows[i].DBSharePct = dbShare(rows[i].TotalMs, whole.dbMs)
	}
	return rows, nil
}

// dbShare em %: as duas contas fecham em horas diferentes (5 min e 1 min), então
// num trecho curto a fatia pode passar do todo.
func dbShare(partMs, wholeMs float64) float64 { return min(100, ratio(partMs, wholeMs)*100) }

// QueryDetail: uma consulta, as rotas que a usam e a linha do tempo dela.
func (r *Reports) QueryDetail(ctx context.Context, w Window, rawID string) (QueryDetail, error) {
	out := QueryDetail{WindowInfo: infoOf(w)}
	id, err := parseQueryID(rawID)
	if err != nil {
		return out, err
	}
	name, sql, err := r.queries.QueryText(ctx, id)
	if err != nil {
		return out, err
	}
	server, err := r.server.ServerTotals(ctx, w.From, w.To)
	if err != nil {
		return out, err
	}
	if out.UsedBy, err = list(r.queries.QueryRoutes(ctx, w.From, w.To, id, maxQueryRoutes)); err != nil {
		return out, err
	}
	out.QueryRow = sumRoutes(out.UsedBy, server.dbMs)
	out.ID, out.Name, out.SQL = queryID(id), name, sql

	// A gravação é de 5 em 5 min: ponto menor que isso deixaria o gráfico furado.
	bucket := max(w.Bucket(), traceWindow)
	out.BucketMinutes = int(bucket / time.Minute)
	points, err := r.queries.QueryTimeline(ctx, w.From, w.To, bucket, id)
	out.Timeline = fillQueryTimeline(axis(w.From, w.To, bucket), points)
	return out, err
}

func sumRoutes(routes []QueryRouteRow, dbMs float64) QueryRow {
	out := QueryRow{RouteCount: len(routes), Routes: []string{}}
	for i, r := range routes {
		out.Requests += r.Requests
		out.Calls += r.Calls
		out.RepeatedRequests += r.RepeatedRequests
		out.TotalMs += r.TotalMs
		out.MaxMs = max(out.MaxMs, r.MaxMs)
		out.MaxPerRequest = max(out.MaxPerRequest, r.MaxPerRequest)
		if i < routesPerQuery {
			out.Routes = append(out.Routes, r.Route)
		}
	}
	out.AvgMs = ratio(out.TotalMs, float64(out.Calls))
	out.DBSharePct = dbShare(out.TotalMs, dbMs)
	return out
}

func fillQueryTimeline(times []time.Time, points []QueryPoint) []QueryPoint {
	byAt := make(map[int64]QueryPoint, len(points))
	for _, p := range points {
		byAt[p.At.Unix()] = p
	}
	out := make([]QueryPoint, 0, len(times))
	for _, at := range times {
		p := byAt[at.Unix()]
		p.At = at
		out = append(out, p)
	}
	return out
}
