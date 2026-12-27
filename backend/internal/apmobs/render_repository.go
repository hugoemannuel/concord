package apmobs

import (
	"context"
	"fmt"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"

	"github.com/jackc/pgx/v5"
)

// UpsertRenderWindows soma os agregados de render recebidos na mesma janela/tela/fase.
func (r *Repository) UpsertRenderWindows(ctx context.Context, rows []RenderWindow) error {
	batch := &pgx.Batch{}
	const q = `INSERT INTO apm_render_windows (
		window_at, screen, phase, renders, slow_renders, total_ms, base_total_ms, max_ms, buckets
	) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
	ON CONFLICT (window_at, screen, phase) DO UPDATE SET
		renders = apm_render_windows.renders + EXCLUDED.renders,
		slow_renders = apm_render_windows.slow_renders + EXCLUDED.slow_renders,
		total_ms = apm_render_windows.total_ms + EXCLUDED.total_ms,
		base_total_ms = apm_render_windows.base_total_ms + EXCLUDED.base_total_ms,
		max_ms = GREATEST(apm_render_windows.max_ms, EXCLUDED.max_ms),
		buckets = ARRAY(
			SELECT COALESCE(a.val, 0) + COALESCE(b.val, 0)
			FROM unnest(apm_render_windows.buckets) WITH ORDINALITY AS a(val, idx)
			FULL OUTER JOIN unnest(EXCLUDED.buckets) WITH ORDINALITY AS b(val, idx) USING (idx)
			ORDER BY idx
		)`
	for _, row := range rows {
		batch.Queue(q, row.WindowAt, row.Screen, row.Phase, row.Renders, row.SlowRenders,
			row.TotalMs, row.BaseTotalMs, row.MaxMs, row.Buckets)
	}
	return execBatch(ctx, r.db, batch, "gravar render window")
}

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

// QueryRenderTimeline devolve a série temporal de renders React.
func (r *Repository) QueryRenderTimeline(ctx context.Context, from, to time.Time, bucket time.Duration) ([]TimelinePoint, error) {
	secs := int64(bucket / time.Second)
	bucketMins := bucket.Minutes()
	const q = `WITH bucketed AS (
		SELECT date_bin(make_interval(secs => $3::double precision), window_at, timestamptz '2026-01-01 00:00:00Z') AS at,
		       sum(renders) AS renders,
		       sum(slow_renders) AS slow_renders,
		       max(max_ms) AS max_ms
		FROM apm_render_windows
		WHERE window_at >= $1 AND window_at <= $2
		GROUP BY at
	),
	hist AS (
		SELECT date_bin(make_interval(secs => $3::double precision), w.window_at, timestamptz '2026-01-01 00:00:00Z') AS at,
		       b.idx, sum(b.val)::bigint AS total
		FROM apm_render_windows w
		CROSS JOIN LATERAL unnest(w.buckets) WITH ORDINALITY AS b(val, idx)
		WHERE w.window_at >= $1 AND w.window_at <= $2
		GROUP BY at, b.idx
	),
	hist_arr AS (
		SELECT at, array_agg(total ORDER BY idx) AS buckets
		FROM hist
		GROUP BY at
	)
	SELECT bk.at, bk.renders, bk.slow_renders, bk.max_ms, ha.buckets
	FROM bucketed bk
	JOIN hist_arr ha USING (at)
	ORDER BY bk.at ASC`
	return queryAll(ctx, r.db, "timeline render", q, func(rows pgx.Rows) (TimelinePoint, error) {
		return scanRenderTimelineRow(rows, bucketMins)
	}, from, to, secs)
}

func scanRenderTimelineRow(rows pgx.Rows, bucketMins float64) (TimelinePoint, error) {
	var p TimelinePoint
	var maxMs float64
	var buckets []int64
	if err := rows.Scan(&p.At, &p.Count, &p.Errors, &maxMs, &buckets); err != nil {
		return p, err
	}
	p.P50Ms = apptrace.QuantileFromCounts(buckets, apptrace.RenderBounds, maxMs, 0.50)
	p.P95Ms = apptrace.QuantileFromCounts(buckets, apptrace.RenderBounds, maxMs, 0.95)
	p.Minutes = bucketMins
	if bucketMins > 0 {
		p.Rate = float64(p.Count) / bucketMins
	}
	return p, nil
}

// QueryRenderScreens agrega métricas por tela e fase no período.
func (r *Repository) QueryRenderScreens(ctx context.Context, from, to time.Time) ([]RenderScreenRow, error) {
	const q = `WITH grouped AS (
		SELECT screen, phase,
		       sum(renders) AS renders, sum(slow_renders) AS slow_renders,
		       sum(total_ms) AS total_ms, sum(base_total_ms) AS base_total_ms,
		       max(max_ms) AS max_ms
		FROM apm_render_windows
		WHERE window_at >= $1 AND window_at <= $2
		GROUP BY screen, phase
	),
	bs AS (
		SELECT w.screen, w.phase, b.idx, sum(b.val)::bigint AS total
		FROM apm_render_windows w
		CROSS JOIN LATERAL unnest(w.buckets) WITH ORDINALITY AS b(val, idx)
		WHERE w.window_at >= $1 AND w.window_at <= $2
		GROUP BY w.screen, w.phase, b.idx
	),
	ba AS (
		SELECT screen, phase, array_agg(total ORDER BY idx) AS buckets
		FROM bs
		GROUP BY screen, phase
	)
	SELECT g.screen, g.phase, g.renders, g.slow_renders, g.total_ms, g.base_total_ms, g.max_ms, ba.buckets
	FROM grouped g
	JOIN ba USING (screen, phase)
	ORDER BY g.total_ms DESC`
	list, err := queryAll(ctx, r.db, "telas render", q, scanRenderScreenRow, from, to)
	if err != nil {
		return nil, err
	}
	return scoreRenderScreenRows(list), nil
}

func scanRenderScreenRow(rows pgx.Rows) (RenderScreenRow, error) {
	var row RenderScreenRow
	var baseTotal float64
	var buckets []int64
	if err := rows.Scan(&row.Screen, &row.Phase, &row.Renders, &row.SlowRenders,
		&row.TotalMs, &baseTotal, &row.MaxMs, &buckets); err != nil {
		return row, err
	}
	row.TypicalMs = apptrace.QuantileFromCounts(buckets, apptrace.RenderBounds, row.MaxMs, 0.50)
	row.ProblemMs = apptrace.QuantileFromCounts(buckets, apptrace.RenderBounds, row.MaxMs, 0.95)
	if row.Renders > 0 {
		row.AvgMs = row.TotalMs / float64(row.Renders)
		row.AvgBaseMs = baseTotal / float64(row.Renders)
		row.SlowPct = int(float64(row.SlowRenders) * 100 / float64(row.Renders))
	}
	row.MemoSavedPct = MemoSavedPercent(row.TotalMs, baseTotal)
	return row, nil
}

func scoreRenderScreenRows(list []RenderScreenRow) []RenderScreenRow {
	var maxRenders int
	var grandTotal float64
	for _, row := range list {
		maxRenders = max(maxRenders, row.Renders)
		grandTotal += row.TotalMs
	}
	for i := range list {
		list[i].Popularity = PopularityScore(list[i].Renders, maxRenders)
		list[i].Agony = AgonyScore(list[i].TotalMs, grandTotal, list[i].ProblemMs)
	}
	return list
}

// QueryRenderDetail devolve a distribuição agregada de uma tela.
func (r *Repository) QueryRenderDetail(ctx context.Context, from, to time.Time, screen string) (RenderDetail, error) {
	const q = `WITH g AS (
		SELECT COALESCE(sum(renders), 0) AS renders, COALESCE(sum(slow_renders), 0) AS slow_renders,
		       COALESCE(sum(total_ms), 0) AS total_ms, COALESCE(sum(base_total_ms), 0) AS base_total_ms,
		       COALESCE(max(max_ms), 0) AS max_ms
		FROM apm_render_windows
		WHERE window_at >= $1 AND window_at <= $2 AND screen = $3
	),
	bs AS (
		SELECT b.idx, sum(b.val)::bigint AS total
		FROM apm_render_windows w
		CROSS JOIN LATERAL unnest(w.buckets) WITH ORDINALITY AS b(val, idx)
		WHERE w.window_at >= $1 AND w.window_at <= $2 AND w.screen = $3
		GROUP BY b.idx
	)
	SELECT g.renders, g.slow_renders, g.total_ms, g.base_total_ms, g.max_ms,
	       COALESCE((SELECT array_agg(total ORDER BY idx) FROM bs), ARRAY[]::bigint[])
	FROM g`
	var d RenderDetail
	var totalMs, baseTotal float64
	var buckets []int64
	if err := r.db.QueryRow(ctx, q, from, to, screen).Scan(
		&d.Renders, &d.SlowRenders, &totalMs, &baseTotal, &d.MaxMs, &buckets,
	); err != nil {
		return RenderDetail{}, fmt.Errorf("consultar detalhe render: %w", err)
	}
	d.Screen = screen
	if d.Renders > 0 {
		d.AvgMs = totalMs / float64(d.Renders)
		d.AvgBaseMs = baseTotal / float64(d.Renders)
	}
	d.MemoSavedPct = MemoSavedPercent(totalMs, baseTotal)
	d.P50Ms = apptrace.QuantileFromCounts(buckets, apptrace.RenderBounds, d.MaxMs, 0.50)
	d.P95Ms = apptrace.QuantileFromCounts(buckets, apptrace.RenderBounds, d.MaxMs, 0.95)
	d.Distribution = BuildDistribution(buckets, apptrace.RenderBounds)
	return d, nil
}

// QueryRenderSamples devolve as amostras mais lentas/recentes de uma tela.
func (r *Repository) QueryRenderSamples(ctx context.Context, from, to time.Time, screen string, limit int) ([]RenderSample, error) {
	const q = `SELECT id, captured_at, screen, phase, actual_ms, base_ms, route_pattern, target, app_version
	FROM apm_render_samples
	WHERE captured_at >= $1 AND captured_at <= $2 AND screen = $3
	ORDER BY actual_ms DESC, captured_at DESC
	LIMIT $4`
	return queryAll(ctx, r.db, "amostras render", q, scanRenderSampleRow, from, to, screen, limit)
}

func scanRenderSampleRow(rows pgx.Rows) (RenderSample, error) {
	var s RenderSample
	err := rows.Scan(&s.ID, &s.CapturedAt, &s.Screen, &s.Phase, &s.ActualMs, &s.BaseMs,
		&s.RoutePattern, &s.Target, &s.AppVersion)
	return s, err
}
