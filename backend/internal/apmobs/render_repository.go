package apmobs

import (
	"cmp"
	"context"
	"fmt"
	"slices"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"

	"github.com/jackc/pgx/v5"
)

// renderAggregate é a soma de várias linhas de apm_render_windows ou
// apm_render_versions (que não tem base_total_ms).
type renderAggregate struct {
	renders     int
	slowRenders int
	totalMs     float64
	baseTotalMs float64
	maxMs       float64
	buckets     []int64
}

func renderSumSQL(baseTotal string) string {
	return `COALESCE(sum(renders), 0), COALESCE(sum(slow_renders), 0), COALESCE(sum(total_ms), 0),
	COALESCE(sum(` + baseTotal + `), 0), COALESCE(max(max_ms), 0), ` + bucketSums(len(apptrace.RenderBounds)+1)
}

var (
	renderAggregateSQL  = renderSumSQL("base_total_ms")
	versionAggregateSQL = renderSumSQL("0::double precision")
)

func (a *renderAggregate) fields() []any {
	return []any{&a.renders, &a.slowRenders, &a.totalMs, &a.baseTotalMs, &a.maxMs, &a.buckets}
}

func (a renderAggregate) quantile(q float64) float64 {
	return apptrace.QuantileFromCounts(a.buckets, apptrace.RenderBounds, a.maxMs, q)
}

func (a renderAggregate) totals() RenderTotals {
	return RenderTotals{
		Renders: a.renders, SlowRenders: a.slowRenders, SlowPct: percent(a.slowRenders, a.renders),
		P50Ms: a.quantile(0.50), P95Ms: a.quantile(0.95), MaxMs: a.maxMs, AvgMs: ratio(a.totalMs, float64(a.renders)),
	}
}

// UpsertRenderWindows soma os agregados recebidos na mesma janela/tela/fase e,
// por hora, na mesma tela/tipo/versão do app.
func (r *Repository) UpsertRenderWindows(ctx context.Context, rows []RenderWindow) error {
	batch := &pgx.Batch{}
	rows = inLockOrder(rows)
	for _, row := range rows {
		batch.Queue(upsertRenderSQL, row.WindowAt, row.Screen, row.Phase, row.Renders, row.SlowRenders,
			row.TotalMs, row.BaseTotalMs, row.MaxMs, row.Buckets)
	}
	for _, row := range rows {
		batch.Queue(upsertVersionSQL, row.WindowAt.Truncate(time.Hour), row.Screen, row.Target, row.AppVersion,
			row.Renders, row.SlowRenders, row.TotalMs, row.MaxMs, row.Buckets)
	}
	return execBatch(ctx, r.db, batch, "gravar render window")
}

// inLockOrder: todos os lotes travam as linhas na mesma ordem. Na ordem que o app
// mandava, dois lotes juntos travavam um ao outro ("deadlock detected", 51 vezes
// em três dias) e um deles se perdia.
func inLockOrder(rows []RenderWindow) []RenderWindow {
	return slices.SortedStableFunc(slices.Values(rows), func(a, b RenderWindow) int {
		return cmp.Or(a.WindowAt.Compare(b.WindowAt), cmp.Compare(a.Screen, b.Screen), cmp.Compare(a.Phase, b.Phase))
	})
}

func addRenderSQL(table string) string {
	return `renders = ` + table + `.renders + EXCLUDED.renders,
		slow_renders = ` + table + `.slow_renders + EXCLUDED.slow_renders,
		total_ms = ` + table + `.total_ms + EXCLUDED.total_ms,
		max_ms = GREATEST(` + table + `.max_ms, EXCLUDED.max_ms),
		buckets = ` + mergeBucketsSQL(table)
}

var upsertRenderSQL = `INSERT INTO apm_render_windows (
	window_at, screen, phase, renders, slow_renders, total_ms, base_total_ms, max_ms, buckets
) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
ON CONFLICT (window_at, screen, phase) DO UPDATE SET
	base_total_ms = apm_render_windows.base_total_ms + EXCLUDED.base_total_ms,
	` + addRenderSQL("apm_render_windows")

var upsertVersionSQL = `INSERT INTO apm_render_versions (
	hour_at, screen, target, app_version, renders, slow_renders, total_ms, max_ms, buckets
) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
ON CONFLICT (hour_at, screen, target, app_version) DO UPDATE SET ` + addRenderSQL("apm_render_versions")

// InsertRenderSamples grava amostras representativas/lentas de render React.
func (r *Repository) InsertRenderSamples(ctx context.Context, samples []RenderSample) error {
	batch := &pgx.Batch{}
	const q = `INSERT INTO apm_render_samples (
		captured_at, screen, phase, actual_ms, base_ms, route_pattern, target, app_version
	) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`
	for _, s := range samples {
		batch.Queue(q, s.CapturedAt, s.Screen, s.Phase, s.ActualMs, s.BaseMs, s.RoutePattern, s.Target, s.AppVersion)
	}
	return execBatch(ctx, r.db, batch, "gravar render sample")
}

// RenderTotals soma uma tela no intervalo (screen vazio = todas).
func (r *Repository) RenderTotals(ctx context.Context, from, to time.Time, screen string) (renderAggregate, error) {
	var a renderAggregate
	q := `SELECT ` + renderAggregateSQL + `
	FROM apm_render_windows
	WHERE window_at >= $1 AND window_at < $2 AND ($3 = '' OR screen = $3)`
	if err := r.db.QueryRow(ctx, q, from, to, screen).Scan(a.fields()...); err != nil {
		return a, fmt.Errorf("total de render: %w", err)
	}
	return a, nil
}

type renderPoint struct {
	at time.Time
	renderAggregate
}

// RenderTimeline soma os renders por ponto do gráfico (só os pontos com dado).
func (r *Repository) RenderTimeline(ctx context.Context, from, to time.Time, bucket time.Duration, screen string) ([]renderPoint, error) {
	q := `SELECT ` + binSQL + ` AS at, ` + renderAggregateSQL + `
	FROM apm_render_windows
	WHERE window_at >= $1 AND window_at < $2 AND ($4 = '' OR screen = $4)
	GROUP BY at`
	return queryAll(ctx, r.db, "linha do tempo de render", q, func(rows pgx.Rows) (renderPoint, error) {
		var p renderPoint
		err := rows.Scan(append([]any{&p.at}, p.fields()...)...)
		return p, err
	}, from, to, bucket.Seconds(), screen)
}

type screenAggregate struct {
	screen string
	phase  string
	renderAggregate
}

// RenderScreens soma por tela e fase no intervalo.
func (r *Repository) RenderScreens(ctx context.Context, from, to time.Time) ([]screenAggregate, error) {
	q := `SELECT screen, phase, ` + renderAggregateSQL + `
	FROM apm_render_windows
	WHERE window_at >= $1 AND window_at < $2
	GROUP BY screen, phase
	ORDER BY sum(total_ms) DESC, screen, phase`
	return queryAll(ctx, r.db, "telas", q, func(rows pgx.Rows) (screenAggregate, error) {
		var s screenAggregate
		err := rows.Scan(append([]any{&s.screen, &s.phase}, s.fields()...)...)
		return s, err
	}, from, to)
}

// RenderVersions soma por tipo e versão do app (screen vazio = todas). A tabela
// é por hora: um trecho menor mostra as horas que encostam nele.
func (r *Repository) RenderVersions(ctx context.Context, from, to time.Time, screen string, limit int) ([]RenderVersionRow, error) {
	q := `SELECT target, app_version, ` + versionAggregateSQL + `
	FROM apm_render_versions
	WHERE hour_at >= $1 AND hour_at < $2 AND ($3 = '' OR screen = $3)
	GROUP BY target, app_version
	ORDER BY sum(renders) DESC, target, app_version
	LIMIT $4`
	return queryAll(ctx, r.db, "render por versão", q, func(rows pgx.Rows) (RenderVersionRow, error) {
		var row RenderVersionRow
		var a renderAggregate
		err := rows.Scan(append([]any{&row.Target, &row.AppVersion}, a.fields()...)...)
		t := a.totals()
		row.Renders, row.SlowPct, row.P95Ms, row.MaxMs = t.Renders, t.SlowPct, t.P95Ms, t.MaxMs
		return row, err
	}, from.Truncate(time.Hour), to, screen, limit)
}

// RenderSamples devolve as amostras mais lentas/recentes de uma tela.
func (r *Repository) RenderSamples(ctx context.Context, from, to time.Time, screen string, limit int) ([]RenderSample, error) {
	const q = `SELECT id, captured_at, screen, phase, actual_ms, base_ms, route_pattern, target, app_version
	FROM apm_render_samples
	WHERE captured_at >= $1 AND captured_at < $2 AND screen = $3
	ORDER BY actual_ms DESC, captured_at DESC
	LIMIT $4`
	return queryAll(ctx, r.db, "amostras render", q, func(rows pgx.Rows) (RenderSample, error) {
		var s RenderSample
		err := rows.Scan(&s.ID, &s.CapturedAt, &s.Screen, &s.Phase, &s.ActualMs, &s.BaseMs,
			&s.RoutePattern, &s.Target, &s.AppVersion)
		return s, err
	}, from, to, screen, limit)
}
