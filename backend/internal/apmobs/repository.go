package apmobs

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Repository persiste e consulta endpoints e traces no Postgres.
type Repository struct {
	db *pgxpool.Pool
}

// NewRepository cria o repositório da aba Desempenho.
func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

func execBatch(ctx context.Context, db *pgxpool.Pool, batch *pgx.Batch, what string) error {
	if batch.Len() == 0 {
		return nil
	}
	br := db.SendBatch(ctx, batch)
	defer br.Close()
	return drainBatch(br, batch.Len(), what)
}

func drainBatch(br pgx.BatchResults, n int, what string) error {
	for range n {
		if _, err := br.Exec(); err != nil {
			return fmt.Errorf("%s: %w", what, err)
		}
	}
	return nil
}

func queryAll[T any](ctx context.Context, db *pgxpool.Pool, what, q string, scan func(pgx.Rows) (T, error), args ...any) ([]T, error) {
	rows, err := db.Query(ctx, q, args...)
	if err != nil {
		return nil, fmt.Errorf("%s: %w", what, err)
	}
	defer rows.Close()
	return collectAll(rows, what, scan)
}

func collectAll[T any](rows pgx.Rows, what string, scan func(pgx.Rows) (T, error)) ([]T, error) {
	var out []T
	for rows.Next() {
		item, err := scan(rows)
		if err != nil {
			return nil, fmt.Errorf("%s: %w", what, err)
		}
		out = append(out, item)
	}
	return out, rows.Err()
}

// InsertEndpointWindows grava o lote de janelas de endpoint por minuto.
func (r *Repository) InsertEndpointWindows(ctx context.Context, rows []EndpointWindow) error {
	batch := &pgx.Batch{}
	const q = `INSERT INTO apm_endpoint_windows (
		window_at, route, response_kind, requests, errors, total_ms, db_ms, app_ms, other_ms,
		query_count, n_plus_one_requests, p50_ms, p95_ms, max_ms, buckets
	) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
	ON CONFLICT (window_at, route, response_kind) DO UPDATE SET
		requests = EXCLUDED.requests, errors = EXCLUDED.errors, total_ms = EXCLUDED.total_ms,
		db_ms = EXCLUDED.db_ms, app_ms = EXCLUDED.app_ms, other_ms = EXCLUDED.other_ms,
		query_count = EXCLUDED.query_count, n_plus_one_requests = EXCLUDED.n_plus_one_requests,
		p50_ms = EXCLUDED.p50_ms, p95_ms = EXCLUDED.p95_ms, max_ms = EXCLUDED.max_ms, buckets = EXCLUDED.buckets`
	for _, row := range rows {
		batch.Queue(q, row.WindowAt, row.Route, row.ResponseKind, row.Requests, row.Errors,
			row.TotalMs, row.DBMs, row.AppMs, row.OtherMs, row.QueryCount, row.NPlusOneRequests,
			row.P50Ms, row.P95Ms, row.MaxMs, row.Buckets)
	}
	return execBatch(ctx, r.db, batch, "gravar endpoint window")
}

// InsertTraces grava os traces representativos da janela de 5 minutos.
func (r *Repository) InsertTraces(ctx context.Context, traces []apptrace.RepresentativeTrace) error {
	batch, err := buildTracesBatch(traces)
	if err != nil {
		return err
	}
	return execBatch(ctx, r.db, batch, "gravar trace")
}

func buildTracesBatch(traces []apptrace.RepresentativeTrace) (*pgx.Batch, error) {
	batch := &pgx.Batch{}
	const q = `INSERT INTO apm_traces (
		captured_at, route, response_kind, status, bucket, total_ms, db_ms, app_ms, other_ms,
		query_count, has_n_plus_one, spans
	) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`
	for _, tr := range traces {
		spansJSON, err := json.Marshal(tr.Spans)
		if err != nil {
			return nil, fmt.Errorf("serializar spans: %w", err)
		}
		batch.Queue(q, tr.CapturedAt, tr.Route, tr.ResponseKind, tr.Status, tr.Bucket,
			tr.TotalMs, tr.DBMs, tr.AppMs, tr.OtherMs, tr.QueryCount, tr.HasNPlusOne, spansJSON)
	}
	return batch, nil
}

// QueryEndpointTimeline devolve a série temporal (p50, p95 e req/min) da janela.
func (r *Repository) QueryEndpointTimeline(ctx context.Context, from, to time.Time, bucket time.Duration) ([]TimelinePoint, error) {
	secs := int64(bucket / time.Second)
	bucketMins := bucket.Minutes()
	const q = `SELECT
		date_bin(make_interval(secs => $3::double precision), window_at, timestamptz '2026-01-01 00:00:00Z') AS at,
		COALESCE(sum(p50_ms * requests) / NULLIF(sum(requests), 0), 0),
		COALESCE(max(p95_ms), 0),
		sum(requests),
		sum(errors)
	FROM apm_endpoint_windows
	WHERE window_at >= $1 AND window_at <= $2
	GROUP BY at
	ORDER BY at ASC`
	return queryAll(ctx, r.db, "timeline endpoints", q, func(rows pgx.Rows) (TimelinePoint, error) {
		return scanEndpointTimelineRow(rows, bucketMins)
	}, from, to, secs)
}

func scanEndpointTimelineRow(rows pgx.Rows, bucketMins float64) (TimelinePoint, error) {
	var p TimelinePoint
	if err := rows.Scan(&p.At, &p.P50Ms, &p.P95Ms, &p.Count, &p.Errors); err != nil {
		return p, err
	}
	p.Minutes = bucketMins
	if bucketMins > 0 {
		p.Rate = float64(p.Count) / bucketMins
	}
	return p, nil
}

// QueryEndpointRows agrega as rotas do período com quantis vindos dos baldes.
func (r *Repository) QueryEndpointRows(ctx context.Context, from, to time.Time, limit int) ([]EndpointRow, error) {
	const q = `WITH grouped AS (
		SELECT route, response_kind,
		       sum(requests) AS requests, sum(errors) AS errors,
		       sum(total_ms) AS total_ms, sum(db_ms) AS db_ms,
		       sum(app_ms) AS app_ms, sum(other_ms) AS other_ms,
		       sum(query_count) AS query_count, sum(n_plus_one_requests) AS n_plus_one_requests,
		       max(max_ms) AS max_ms
		FROM apm_endpoint_windows
		WHERE window_at >= $1 AND window_at <= $2
		GROUP BY route, response_kind
	),
	bucket_sums AS (
		SELECT w.route, w.response_kind, b.idx, sum(b.val)::bigint AS total
		FROM apm_endpoint_windows w
		CROSS JOIN LATERAL unnest(w.buckets) WITH ORDINALITY AS b(val, idx)
		WHERE w.window_at >= $1 AND w.window_at <= $2
		GROUP BY w.route, w.response_kind, b.idx
	),
	bucket_arrays AS (
		SELECT route, response_kind, array_agg(total ORDER BY idx) AS buckets
		FROM bucket_sums
		GROUP BY route, response_kind
	)
	SELECT g.route, g.response_kind, g.requests, g.errors, g.total_ms, g.db_ms, g.app_ms, g.other_ms,
	       g.query_count, g.n_plus_one_requests, g.max_ms, ba.buckets
	FROM grouped g
	JOIN bucket_arrays ba USING (route, response_kind)
	ORDER BY g.total_ms DESC
	LIMIT $3`
	list, err := queryAll(ctx, r.db, "endpoints", q, scanEndpointRow, from, to, limit)
	if err != nil {
		return nil, err
	}
	return scoreEndpointRows(list), nil
}

func scanEndpointRow(rows pgx.Rows) (EndpointRow, error) {
	var row EndpointRow
	var dbMs, appMs, otherMs float64
	var queryCount, nPlusOneReqs int
	var buckets []int64
	if err := rows.Scan(&row.Route, &row.ResponseKind, &row.Requests, &row.Errors,
		&row.TotalMs, &dbMs, &appMs, &otherMs, &queryCount, &nPlusOneReqs, &row.MaxMs, &buckets); err != nil {
		return row, err
	}
	row.TypicalMs = apptrace.QuantileFromCounts(buckets, apptrace.Bounds, row.MaxMs, 0.50)
	row.ProblemMs = apptrace.QuantileFromCounts(buckets, apptrace.Bounds, row.MaxMs, 0.95)
	if row.Requests > 0 {
		row.AvgMs = row.TotalMs / float64(row.Requests)
		row.AvgQueries = float64(queryCount) / float64(row.Requests)
		row.NPlusOnePct = int(float64(nPlusOneReqs) * 100 / float64(row.Requests))
	}
	row.HasNPlusOne = nPlusOneReqs > 0
	row.DBSharePct = BreakdownPercents(appMs, dbMs, otherMs).DB
	return row, nil
}

func scoreEndpointRows(list []EndpointRow) []EndpointRow {
	var maxReqs int
	var grandTotal float64
	for _, row := range list {
		maxReqs = max(maxReqs, row.Requests)
		grandTotal += row.TotalMs
	}
	for i := range list {
		list[i].Popularity = PopularityScore(list[i].Requests, maxReqs)
		list[i].Agony = AgonyScore(list[i].TotalMs, grandTotal, list[i].ProblemMs)
	}
	return list
}

// QueryEndpointDetail retorna distribuição e breakdown de uma rota específica.
func (r *Repository) QueryEndpointDetail(ctx context.Context, from, to time.Time, route, kind string) (EndpointDetail, error) {
	const q = `WITH g AS (
		SELECT COALESCE(sum(requests), 0) AS requests, COALESCE(sum(errors), 0) AS errors,
		       COALESCE(sum(total_ms), 0) AS total_ms, COALESCE(sum(db_ms), 0) AS db_ms,
		       COALESCE(sum(app_ms), 0) AS app_ms, COALESCE(sum(other_ms), 0) AS other_ms,
		       COALESCE(max(max_ms), 0) AS max_ms
		FROM apm_endpoint_windows
		WHERE window_at >= $1 AND window_at <= $2 AND route = $3 AND response_kind = $4
	),
	bs AS (
		SELECT b.idx, sum(b.val)::bigint AS total
		FROM apm_endpoint_windows w
		CROSS JOIN LATERAL unnest(w.buckets) WITH ORDINALITY AS b(val, idx)
		WHERE w.window_at >= $1 AND w.window_at <= $2 AND w.route = $3 AND w.response_kind = $4
		GROUP BY b.idx
	)
	SELECT g.requests, g.errors, g.total_ms, g.db_ms, g.app_ms, g.other_ms, g.max_ms,
	       COALESCE((SELECT array_agg(total ORDER BY idx) FROM bs), ARRAY[]::bigint[])
	FROM g`
	var d EndpointDetail
	var totalMs, dbMs, appMs, otherMs float64
	var buckets []int64
	if err := r.db.QueryRow(ctx, q, from, to, route, kind).Scan(
		&d.Requests, &d.Errors, &totalMs, &dbMs, &appMs, &otherMs, &d.MaxMs, &buckets,
	); err != nil {
		return EndpointDetail{}, fmt.Errorf("consultar detalhe endpoint: %w", err)
	}
	d.Route, d.ResponseKind = route, kind
	if d.Requests > 0 {
		d.AvgMs = totalMs / float64(d.Requests)
	}
	d.P50Ms = apptrace.QuantileFromCounts(buckets, apptrace.Bounds, d.MaxMs, 0.50)
	d.P95Ms = apptrace.QuantileFromCounts(buckets, apptrace.Bounds, d.MaxMs, 0.95)
	d.Breakdown = BreakdownPercents(appMs, dbMs, otherMs)
	d.Distribution = BuildDistribution(buckets, apptrace.Bounds)
	return d, nil
}

// QueryTraces busca os traces mais recentes de uma rota.
func (r *Repository) QueryTraces(ctx context.Context, from, to time.Time, route, kind string, limit int) ([]StoredTrace, error) {
	const q = `SELECT id, captured_at, route, response_kind, status, bucket,
	       total_ms, db_ms, app_ms, other_ms, query_count, has_n_plus_one, spans
	FROM apm_traces
	WHERE captured_at >= $1 AND captured_at <= $2 AND route = $3 AND response_kind = $4
	ORDER BY total_ms DESC, captured_at DESC
	LIMIT $5`
	return queryAll(ctx, r.db, "traces", q, scanTraceRow, from, to, route, kind, limit)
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

// DeleteExpired apaga registros mais antigos que before nas 4 tabelas de APM.
func (r *Repository) DeleteExpired(ctx context.Context, before time.Time) error {
	stmts := []string{
		`DELETE FROM apm_endpoint_windows WHERE window_at < $1`,
		`DELETE FROM apm_traces WHERE captured_at < $1`,
		`DELETE FROM apm_render_windows WHERE window_at < $1`,
		`DELETE FROM apm_render_samples WHERE captured_at < $1`,
	}
	for _, stmt := range stmts {
		if _, err := r.db.Exec(ctx, stmt, before); err != nil {
			return fmt.Errorf("limpar apm antigo: %w", err)
		}
	}
	return nil
}
