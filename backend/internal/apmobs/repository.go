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

// Repository grava e consulta as tabelas apm_* no Postgres.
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

// addUpdateSQL: a linha do mesmo minuto soma em vez de trocar. O relógio do
// coletor pode cair duas vezes no mesmo minuto, e num deploy o processo novo
// grava no minuto do antigo: trocar perdia o que já estava lá.
func addUpdateSQL(table string) string {
	add := func(col string) string { return col + " = " + table + "." + col + " + EXCLUDED." + col }
	return add("requests") + ", " + add("errors") + ", " + add("errors_5xx") + ", " + add("total_ms") + ", " +
		add("db_ms") + ", " + add("app_ms") + ", " + add("other_ms") + ", " + add("query_count") + ", " +
		add("n_plus_one_requests") + ", max_ms = GREATEST(" + table + ".max_ms, EXCLUDED.max_ms), buckets = " +
		mergeBucketsSQL(table)
}

var insertMinuteSQL = `INSERT INTO apm_minutes (
	window_at, requests, errors, errors_5xx, total_ms, db_ms, app_ms, other_ms,
	query_count, n_plus_one_requests, max_ms, buckets
) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
ON CONFLICT (window_at) DO UPDATE SET ` + addUpdateSQL("apm_minutes")

// InsertMinute grava o total do minuto, mesmo zerado.
func (r *Repository) InsertMinute(ctx context.Context, m MinuteRow) error {
	_, err := r.db.Exec(ctx, insertMinuteSQL, m.WindowAt, m.Requests, m.Errors, m.Errors5xx, m.TotalMs,
		m.DBMs, m.AppMs, m.OtherMs, m.QueryCount, m.NPlusOneRequests, m.MaxMs, m.Buckets)
	if err != nil {
		return fmt.Errorf("gravar minuto: %w", err)
	}
	return nil
}

// p50_ms e p95_ms continuam gravados por causa das colunas NOT NULL; os
// relatórios usam o histograma.
var insertEndpointSQL = `INSERT INTO apm_endpoint_windows (
	window_at, route, response_kind, requests, errors, errors_5xx, statuses, total_ms, db_ms, app_ms, other_ms,
	query_count, n_plus_one_requests, p50_ms, p95_ms, max_ms, buckets
) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
ON CONFLICT (window_at, route, response_kind) DO UPDATE SET
	p50_ms = EXCLUDED.p50_ms, p95_ms = EXCLUDED.p95_ms,
	statuses = (
		SELECT COALESCE(jsonb_object_agg(s.key, s.total), '{}')
		FROM (
			SELECT u.key, sum(u.value::int) AS total
			FROM (
				SELECT * FROM jsonb_each_text(apm_endpoint_windows.statuses)
				UNION ALL
				SELECT * FROM jsonb_each_text(EXCLUDED.statuses)
			) u
			GROUP BY u.key
		) s
	), ` + addUpdateSQL("apm_endpoint_windows")

// InsertEndpointWindows grava o lote de janelas de endpoint por minuto.
func (r *Repository) InsertEndpointWindows(ctx context.Context, rows []EndpointWindow) error {
	batch := &pgx.Batch{}
	for _, row := range rows {
		batch.Queue(insertEndpointSQL, row.WindowAt, row.Route, row.ResponseKind, row.Requests, row.Errors, row.Errors5xx,
			statusMap(row.Statuses), row.TotalMs, row.DBMs, row.AppMs, row.OtherMs, row.QueryCount, row.NPlusOneRequests,
			row.P50Ms, row.P95Ms, row.MaxMs, row.Buckets)
	}
	return execBatch(ctx, r.db, batch, "gravar endpoint window")
}

func statusMap(statuses map[int]int) map[int]int {
	if statuses == nil {
		return map[int]int{}
	}
	return statuses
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

// InsertQueries grava as consultas da janela de 5 minutos e o texto delas.
func (r *Repository) InsertQueries(ctx context.Context, rows []QueryWindow) error {
	batch := &pgx.Batch{}
	// O texto quase nunca muda: só atualiza o "visto em" uma vez por dia.
	const saveText = `INSERT INTO apm_queries (id, label, sql, seen_at) VALUES ($1,$2,$3,$4)
		ON CONFLICT (id) DO UPDATE SET seen_at = EXCLUDED.seen_at
		WHERE apm_queries.seen_at < EXCLUDED.seen_at - interval '1 day'`
	const saveWindow = `INSERT INTO apm_query_windows (
		window_at, query_id, route, requests, calls, errors, repeated_requests, max_per_request, total_ms, max_ms
	) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
	ON CONFLICT (window_at, query_id, route) DO UPDATE SET
		requests = apm_query_windows.requests + EXCLUDED.requests,
		calls = apm_query_windows.calls + EXCLUDED.calls,
		errors = apm_query_windows.errors + EXCLUDED.errors,
		repeated_requests = apm_query_windows.repeated_requests + EXCLUDED.repeated_requests,
		max_per_request = GREATEST(apm_query_windows.max_per_request, EXCLUDED.max_per_request),
		total_ms = apm_query_windows.total_ms + EXCLUDED.total_ms,
		max_ms = GREATEST(apm_query_windows.max_ms, EXCLUDED.max_ms)`
	seen := map[uint64]bool{}
	for _, row := range rows {
		id := row.Shape.ID
		if !seen[id] {
			seen[id] = true
			batch.Queue(saveText, int64(id), row.Shape.Label, row.Shape.SQL, row.WindowAt)
		}
		batch.Queue(saveWindow, row.WindowAt, int64(id), row.Route, row.Requests, row.Calls, row.Errors,
			row.RepeatedRequests, row.MaxPerRequest, row.TotalMs, row.MaxMs)
	}
	return execBatch(ctx, r.db, batch, "gravar consultas")
}

// DeleteExpired apaga registros mais antigos que before nas tabelas de APM.
func (r *Repository) DeleteExpired(ctx context.Context, before time.Time) error {
	stmts := []string{
		`DELETE FROM apm_minutes WHERE window_at < $1`,
		`DELETE FROM apm_endpoint_windows WHERE window_at < $1`,
		`DELETE FROM apm_traces WHERE captured_at < $1`,
		`DELETE FROM apm_query_windows WHERE window_at < $1`,
		// Um dia de folga: o "visto em" só anda uma vez por dia (InsertQueries).
		`DELETE FROM apm_queries WHERE seen_at < $1::timestamptz - interval '1 day'`,
		`DELETE FROM apm_render_windows WHERE window_at < $1`,
		`DELETE FROM apm_render_versions WHERE hour_at < $1`,
		`DELETE FROM apm_render_samples WHERE captured_at < $1`,
	}
	for _, stmt := range stmts {
		if _, err := r.db.Exec(ctx, stmt, before); err != nil {
			return fmt.Errorf("limpar apm antigo: %w", err)
		}
	}
	return nil
}
