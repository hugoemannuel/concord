package apmobs

import (
	"fmt"
	"math"
	"strings"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"

	"github.com/jackc/pgx/v5"
)

// aggregate é a soma de várias linhas de apm_minutes ou apm_endpoint_windows
// (as colunas têm os mesmos nomes). Os percentis saem do histograma somado:
// média de p95 não é p95.
type aggregate struct {
	minutes   int
	requests  int
	errors    int
	errors5xx int
	totalMs   float64
	dbMs      float64
	appMs     float64
	otherMs   float64
	queries   int
	nPlusOne  int
	maxMs     float64
	buckets   []int64
}

// aggregateSQL soma as linhas; count(*) é a quantidade de minutos quando há uma
// linha por minuto (apm_minutes).
var aggregateSQL = `count(*), COALESCE(sum(requests), 0), COALESCE(sum(errors), 0), COALESCE(sum(errors_5xx), 0),
	COALESCE(sum(total_ms), 0), COALESCE(sum(db_ms), 0), COALESCE(sum(app_ms), 0), COALESCE(sum(other_ms), 0),
	COALESCE(sum(query_count), 0), COALESCE(sum(n_plus_one_requests), 0), COALESCE(max(max_ms), 0), ` +
	bucketSums(len(apptrace.Bounds)+1)

// bucketSums soma o histograma balde a balde numa varredura só (abrir o vetor
// com unnest multiplicaria as linhas por 15).
func bucketSums(size int) string {
	parts := make([]string, size)
	for i := range parts {
		parts[i] = fmt.Sprintf("COALESCE(sum(buckets[%d]), 0)", i+1)
	}
	return "ARRAY[" + strings.Join(parts, ",") + "]::bigint[]"
}

// mergeBucketsSQL soma o histograma que já está na linha com o que chegou.
func mergeBucketsSQL(table string) string {
	return `ARRAY(
		SELECT COALESCE(a.val, 0) + COALESCE(b.val, 0)
		FROM unnest(` + table + `.buckets) WITH ORDINALITY AS a(val, idx)
		FULL OUTER JOIN unnest(EXCLUDED.buckets) WITH ORDINALITY AS b(val, idx) USING (idx)
		ORDER BY idx
	)`
}

func (a *aggregate) fields() []any {
	return []any{&a.minutes, &a.requests, &a.errors, &a.errors5xx, &a.totalMs, &a.dbMs, &a.appMs, &a.otherMs,
		&a.queries, &a.nPlusOne, &a.maxMs, &a.buckets}
}

func (a aggregate) quantile(q float64) float64 {
	return apptrace.QuantileFromCounts(a.buckets, apptrace.Bounds, a.maxMs, q)
}

func (a aggregate) totals() Totals {
	return Totals{
		Minutes: a.minutes, Requests: a.requests, RequestsPerMin: ratio(float64(a.requests), float64(a.minutes)),
		Errors5xx: a.errors5xx, Errors4xx: a.errors - a.errors5xx,
		ErrorPct: percent(a.errors5xx, a.requests), RefusedPct: percent(a.errors-a.errors5xx, a.requests),
		AvgMs: ratio(a.totalMs, float64(a.requests)),
		P50Ms: a.quantile(0.50), P95Ms: a.quantile(0.95), P99Ms: a.quantile(0.99), MaxMs: a.maxMs,
		DBMsPerRequest: ratio(a.dbMs, float64(a.requests)), DBSharePct: a.breakdown().DB,
		QueriesPerRequest: ratio(float64(a.queries), float64(a.requests)),
		NPlusOnePct:       percent(a.nPlusOne, a.requests),
	}
}

func (a aggregate) breakdown() BreakdownPct { return BreakdownPercents(a.appMs, a.dbMs, a.otherMs) }

// timelineRow é um ponto com dado, antes de completar o eixo.
type timelineRow struct {
	at time.Time
	aggregate
}

func (r timelineRow) point() TimelinePoint {
	p := TimelinePoint{
		At: r.at, Count: r.requests, Errors: r.errors, Errors5xx: r.errors5xx,
		Minutes: float64(r.minutes), Rate: ratio(float64(r.requests), float64(r.minutes)),
	}
	if r.requests > 0 {
		p50, p95 := r.quantile(0.50), r.quantile(0.95)
		p.P50Ms, p.P95Ms, p.DBSharePct = &p50, &p95, r.breakdown().DB
	}
	return p
}

func scanTimelineRow(rows pgx.Rows) (timelineRow, error) {
	var r timelineRow
	err := rows.Scan(append([]any{&r.at}, r.fields()...)...)
	return r, err
}

func ratio(part, whole float64) float64 {
	if whole <= 0 {
		return 0
	}
	return part / whole
}

// percent com duas casas: 1 falha em mil pedidos não pode virar 0%.
func percent(part, whole int) float64 {
	return math.Round(ratio(float64(part), float64(whole))*10000) / 100
}
