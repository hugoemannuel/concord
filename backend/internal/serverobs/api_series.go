package serverobs

import (
	"context"
	"fmt"
	"strings"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"

	"github.com/jackc/pgx/v5"
)

// As séries do painel. O percentil de um período sai das faixas de latência
// somadas (ADR 0167): a média dos p50 e o maior p95 não são percentil de nada.
// Em 30/12/2026 o pior minuto da API dizia p95 de 15,6 s num dia em que 95% dos
// pedidos levaram menos de 250 ms.

// latencySQL: as faixas somadas, quantas linhas com pedidos não as têm (as de
// antes da coluna) e o maior tempo.
var latencySQL = func() string {
	sums := make([]string, len(apptrace.Bounds)+1)
	for i := range sums {
		sums[i] = fmt.Sprintf("COALESCE(sum(buckets[%d]), 0)", i+1)
	}
	return "ARRAY[" + strings.Join(sums, ", ") + "]::bigint[], count(*) FILTER (WHERE buckets IS NULL AND requests > 0), max(max_ms)"
}()

// latency: as colunas de latencySQL.
type latency struct {
	buckets []int64
	missing int
	max     *float64
}

func (l *latency) fields() []any { return []any{&l.buckets, &l.missing, &l.max} }

// quantile: o percentil do período; fallback se alguma linha não tem as faixas.
func (l *latency) quantile(q float64, fallback *float64) *float64 {
	if l.missing > 0 || l.max == nil {
		return fallback
	}
	v := apptrace.QuantileFromCounts(l.buckets, apptrace.Bounds, *l.max, q)
	return &v
}

var apiSeriesSQL = `
SELECT date_bin(make_interval(secs => $3), minute, $1) AS at, count(*)::int,
	sum(requests)::int, sum(status_4xx)::int, sum(status_5xx)::int,
	(sum(p50_ms * requests) / nullif(sum(requests) FILTER (WHERE p50_ms IS NOT NULL), 0))::real, max(p95_ms), sum(panics)::int,
	max(ws_open), sum(ws_disconnects)::int, max(goroutines), max(heap_mb),
	max(db_in_use), sum(db_waits)::int, ` + latencySQL + `
FROM api_metrics WHERE minute >= $1 AND minute < $2
GROUP BY 1 ORDER BY 1`

// APISeries: os minutos em [from, to) em baldes de bucket.
func (r *APIRepository) APISeries(ctx context.Context, from, to time.Time, bucket time.Duration) ([]APIPoint, error) {
	rows, _ := r.db.Query(ctx, apiSeriesSQL, from, to, bucket.Seconds())
	out, err := pgx.CollectRows(rows, scanAPIPoint)
	if err != nil {
		return nil, fmt.Errorf("série de api_metrics: %w", err)
	}
	return out, nil
}

func scanAPIPoint(row pgx.CollectableRow) (APIPoint, error) {
	var p APIPoint
	var l latency
	err := row.Scan(append([]any{&p.At, &p.Minutes, &p.Requests, &p.Status4xx, &p.Status5xx, &p.P50Ms, &p.P95Ms,
		&p.Panics, &p.WSOpen, &p.WSDisconnects, &p.Goroutines, &p.HeapMB, &p.DBInUse, &p.DBWaits}, l.fields()...)...)
	p.MaxMs = l.max
	p.P50Ms, p.P95PeriodMs = l.quantile(0.50, p.P50Ms), l.quantile(0.95, nil)
	return p, err
}

var routesSQL = `
SELECT route, sum(requests)::int, sum(status_4xx)::int, sum(status_5xx)::int,
	(sum(total_ms) / nullif(sum(requests), 0))::real, max(p95_ms), sum(total_ms)::real, ` + latencySQL + `
FROM api_route_metrics WHERE minute > $1 AND minute <= $2
GROUP BY route ORDER BY 4 DESC, 7 DESC, route LIMIT $3`

// Routes: as rotas do período, com 5xx primeiro e depois as que mais gastaram
// tempo. A janela cobre os 5 min antes de minute: por isso o > e o <=.
func (r *APIRepository) Routes(ctx context.Context, from, to time.Time, limit int) ([]RouteRow, error) {
	rows, _ := r.db.Query(ctx, routesSQL, from, to, limit)
	out, err := pgx.CollectRows(rows, scanRouteRow)
	if err != nil {
		return nil, fmt.Errorf("rotas de api_route_metrics: %w", err)
	}
	return out, nil
}

func scanRouteRow(row pgx.CollectableRow) (RouteRow, error) {
	var x RouteRow
	var l latency
	err := row.Scan(append([]any{&x.Route, &x.Requests, &x.Status4xx, &x.Status5xx, &x.AvgMs, &x.P95Ms, &x.TotalMs}, l.fields()...)...)
	x.MaxMs, x.P95Ms = l.max, l.quantile(0.95, x.P95Ms)
	return x, err
}
