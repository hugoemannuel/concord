package apmobs

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"

	"github.com/jackc/pgx/v5"
)

// ignoredRoute: o /ws era medido como pedido e "durava" a conexão inteira
// (horas). O servidor não mede mais (cmd/wire_apmobs.go); as linhas antigas saem
// sozinhas pela retenção e, até lá, nenhum relatório olha para elas.
const ignoredRoute = "GET /ws"

const validRoutes = " route <> '" + ignoredRoute + "' "

// minutesSQL são os minutos de [$1, $2): os de apm_minutes e, antes de ela
// existir, a soma das rotas do minuto (sem as que não couberam na gravação).
// Passada a retenção, a segunda parte não acha mais nada.
var minutesSQL = `(
	SELECT window_at, requests, errors, errors_5xx, total_ms, db_ms, app_ms, other_ms, query_count,
	       n_plus_one_requests, max_ms, buckets
	FROM apm_minutes
	WHERE window_at >= $1 AND window_at < $2
	UNION ALL
	SELECT window_at, sum(requests), sum(errors), sum(errors_5xx), sum(total_ms), sum(db_ms), sum(app_ms),
	       sum(other_ms), sum(query_count), sum(n_plus_one_requests), max(max_ms), ` +
	bucketSums(len(apptrace.Bounds)+1) + `
	FROM apm_endpoint_windows
	WHERE window_at >= $1 AND window_at < LEAST($2::timestamptz, (SELECT min(window_at) FROM apm_minutes)) AND` + validRoutes + `
	GROUP BY window_at
) minutes`

// routeAggregate é a soma de uma rota no intervalo.
type routeAggregate struct {
	route string
	aggregate
}

func scanRouteAggregate(rows pgx.Rows) (routeAggregate, error) {
	var r routeAggregate
	err := rows.Scan(append([]any{&r.route}, r.fields()...)...)
	return r, err
}

// ServerTotals soma apm_minutes em [from, to).
func (r *Repository) ServerTotals(ctx context.Context, from, to time.Time) (aggregate, error) {
	var a aggregate
	q := `SELECT ` + aggregateSQL + ` FROM ` + minutesSQL
	if err := r.db.QueryRow(ctx, q, from, to).Scan(a.fields()...); err != nil {
		return a, fmt.Errorf("total do servidor: %w", err)
	}
	return a, nil
}

// ServerTimeline soma apm_minutes por ponto do gráfico.
func (r *Repository) ServerTimeline(ctx context.Context, from, to time.Time, bucket time.Duration) ([]timelineRow, error) {
	q := `SELECT ` + binSQL + ` AS at, ` + aggregateSQL + `
	FROM ` + minutesSQL + `
	GROUP BY at`
	return queryAll(ctx, r.db, "linha do tempo", q, scanTimelineRow, from, to, bucket.Seconds())
}

// measuredBounds: o primeiro e o último minuto medidos, e desde quando a medição
// separa falha de recusa (nulos sem nada).
type measuredBounds struct{ first, last, detailed *time.Time }

// MeasuredBounds devolve os limites do que está guardado.
func (r *Repository) MeasuredBounds(ctx context.Context) (measuredBounds, error) {
	const q = `SELECT LEAST((SELECT min(window_at) FROM apm_minutes), (SELECT min(window_at) FROM apm_endpoint_windows)),
	       GREATEST((SELECT max(window_at) FROM apm_minutes), (SELECT max(window_at) FROM apm_endpoint_windows)),
	       (SELECT min(window_at) FROM apm_minutes)`
	var b measuredBounds
	if err := r.db.QueryRow(ctx, q).Scan(&b.first, &b.last, &b.detailed); err != nil {
		return b, fmt.Errorf("limites da coleta: %w", err)
	}
	return b, nil
}

// Routes soma as rotas do intervalo, as que gastaram mais tempo primeiro.
func (r *Repository) Routes(ctx context.Context, from, to time.Time, limit int) ([]routeAggregate, error) {
	q := `SELECT route, ` + aggregateSQL + `
	FROM apm_endpoint_windows
	WHERE window_at >= $1 AND window_at < $2 AND` + validRoutes + `
	GROUP BY route
	ORDER BY sum(total_ms) DESC, route
	LIMIT $3`
	return queryAll(ctx, r.db, "rotas", q, scanRouteAggregate, from, to, limit)
}

// RoutesByName soma só as rotas pedidas (a comparação com o período anterior).
func (r *Repository) RoutesByName(ctx context.Context, from, to time.Time, routes []string) ([]routeAggregate, error) {
	q := `SELECT route, ` + aggregateSQL + `
	FROM apm_endpoint_windows
	WHERE route = ANY($3) AND window_at >= $1 AND window_at < $2 AND` + validRoutes + `
	GROUP BY route`
	return queryAll(ctx, r.db, "rotas do período anterior", q, scanRouteAggregate, from, to, routes)
}

// RouteTimeline soma uma rota por ponto do gráfico.
func (r *Repository) RouteTimeline(ctx context.Context, from, to time.Time, bucket time.Duration, route string) ([]timelineRow, error) {
	q := `SELECT ` + binSQL + ` AS at, ` + aggregateSQL + `
	FROM apm_endpoint_windows
	WHERE route = $4 AND window_at >= $1 AND window_at < $2 AND` + validRoutes + `
	GROUP BY at`
	return queryAll(ctx, r.db, "linha do tempo da rota", q, scanTimelineRow, from, to, bucket.Seconds(), route)
}

// RouteStatuses conta as respostas de erro da rota por status.
func (r *Repository) RouteStatuses(ctx context.Context, from, to time.Time, route string) ([]StatusCount, error) {
	const q = `SELECT s.key::int, sum(s.value::int)::int
	FROM apm_endpoint_windows w CROSS JOIN LATERAL jsonb_each_text(w.statuses) AS s
	WHERE w.route = $3 AND w.window_at >= $1 AND w.window_at < $2 AND` + validRoutes + `
	GROUP BY s.key
	ORDER BY 2 DESC, 1`
	return queryAll(ctx, r.db, "status da rota", q, func(rows pgx.Rows) (StatusCount, error) {
		var s StatusCount
		err := rows.Scan(&s.Status, &s.Count)
		return s, err
	}, from, to, route)
}

// Traces devolve os exemplos da rota: até perBucket de cada tipo (falha, lento,
// típico, rápido), do mais lento para o mais rápido.
func (r *Repository) Traces(ctx context.Context, from, to time.Time, route string, perBucket int) ([]StoredTrace, error) {
	const q = `SELECT id, captured_at, route, response_kind, status, bucket,
	       total_ms, db_ms, app_ms, other_ms, query_count, has_n_plus_one, spans
	FROM (
		SELECT *, row_number() OVER (PARTITION BY status >= 500, bucket ORDER BY total_ms DESC, id DESC) AS pos
		FROM apm_traces
		WHERE route = $3 AND captured_at >= $1 AND captured_at < $2 AND` + validRoutes + `
	) t
	WHERE pos <= $4
	ORDER BY total_ms DESC, id DESC`
	return queryAll(ctx, r.db, "exemplos da rota", q, scanTraceRow, from, to, route, perBucket)
}

func scanTraceRow(rows pgx.Rows) (StoredTrace, error) {
	var tr StoredTrace
	var spansJSON []byte
	if err := rows.Scan(&tr.ID, &tr.CapturedAt, &tr.Route, &tr.ResponseKind, &tr.Status,
		&tr.Bucket, &tr.TotalMs, &tr.DBMs, &tr.AppMs, &tr.OtherMs, &tr.QueryCount,
		&tr.HasNPlusOne, &spansJSON); err != nil {
		return tr, err
	}
	_ = json.Unmarshal(spansJSON, &tr.Spans)
	return tr, nil
}
