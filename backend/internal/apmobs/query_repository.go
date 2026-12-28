package apmobs

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"
)

// ErrQueryNotFound: a consulta não existe (ou já passou da retenção).
var ErrQueryNotFound = errors.New("consulta não encontrada")

// routesPerQuery: quantas rotas vêm na lista de consultas (o detalhe traz todas).
const routesPerQuery = 3

// detailBounds: consultas são gravadas de 5 em 5 minutos, com a hora do fim da
// janela. Um trecho menor que isso mostra as janelas que encostam nele.
func detailBounds(from, to time.Time) (time.Time, time.Time) { return from, to.Add(traceWindow) }

// queryID em hexadecimal, sempre com 16 dígitos.
func queryID(id int64) string { return fmt.Sprintf("%016x", uint64(id)) }

func parseQueryID(raw string) (int64, error) {
	id, err := strconv.ParseUint(raw, 16, 64)
	if err != nil {
		return 0, ErrQueryNotFound
	}
	return int64(id), nil
}

// Queries soma as consultas do intervalo (route vazio = todas), as que gastaram
// mais tempo primeiro.
func (r *Repository) Queries(ctx context.Context, from, to time.Time, route string, limit int) ([]QueryRow, error) {
	from, to = detailBounds(from, to)
	const q = `WITH pairs AS (
		SELECT query_id, route, sum(requests) AS requests, sum(calls) AS calls, sum(errors) AS errors,
		       sum(repeated_requests) AS repeated, max(max_per_request) AS max_per_request,
		       sum(total_ms) AS total_ms, max(max_ms) AS max_ms
		FROM apm_query_windows
		WHERE window_at > $1 AND window_at < $2 AND ($3 = '' OR route = $3)
		GROUP BY query_id, route
	), totals AS (
		SELECT query_id, sum(requests) AS requests, sum(calls) AS calls, sum(errors) AS errors,
		       sum(repeated) AS repeated, max(max_per_request) AS max_per_request,
		       sum(total_ms) AS total_ms, max(max_ms) AS max_ms, count(*) AS routes,
		       (array_agg(route ORDER BY total_ms DESC, route))[1:$4] AS top_routes
		FROM pairs
		GROUP BY query_id
		ORDER BY sum(total_ms) DESC, query_id
		LIMIT $5
	)
	SELECT t.query_id, q.label, q.sql, t.requests, t.calls, t.errors, t.repeated, t.max_per_request,
	       t.total_ms, t.max_ms, t.routes, t.top_routes
	FROM totals t JOIN apm_queries q ON q.id = t.query_id
	ORDER BY t.total_ms DESC, t.query_id`
	return queryAll(ctx, r.db, "consultas", q, scanQueryRow, from, to, route, routesPerQuery, limit)
}

func scanQueryRow(rows pgx.Rows) (QueryRow, error) {
	var row QueryRow
	var id int64
	err := rows.Scan(&id, &row.Name, &row.SQL, &row.Requests, &row.Calls, &row.Errors, &row.RepeatedRequests,
		&row.MaxPerRequest, &row.TotalMs, &row.MaxMs, &row.RouteCount, &row.Routes)
	row.ID = queryID(id)
	row.AvgMs = ratio(row.TotalMs, float64(row.Calls))
	return row, err
}

// QueryText devolve o rótulo e o SQL de uma consulta.
func (r *Repository) QueryText(ctx context.Context, id int64) (name, sql string, err error) {
	err = r.db.QueryRow(ctx, `SELECT label, sql FROM apm_queries WHERE id = $1`, id).Scan(&name, &sql)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", "", ErrQueryNotFound
	}
	if err != nil {
		return "", "", fmt.Errorf("texto da consulta: %w", err)
	}
	return name, sql, nil
}

// QueryRoutes devolve as rotas que usam a consulta no intervalo.
func (r *Repository) QueryRoutes(ctx context.Context, from, to time.Time, id int64, limit int) ([]QueryRouteRow, error) {
	from, to = detailBounds(from, to)
	const q = `SELECT route, sum(requests), sum(calls), sum(repeated_requests), max(max_per_request), sum(total_ms), max(max_ms)
	FROM apm_query_windows
	WHERE query_id = $3 AND window_at > $1 AND window_at < $2
	GROUP BY route
	ORDER BY sum(total_ms) DESC, route
	LIMIT $4`
	return queryAll(ctx, r.db, "rotas da consulta", q, func(rows pgx.Rows) (QueryRouteRow, error) {
		var row QueryRouteRow
		err := rows.Scan(&row.Route, &row.Requests, &row.Calls, &row.RepeatedRequests, &row.MaxPerRequest, &row.TotalMs, &row.MaxMs)
		row.AvgMs = ratio(row.TotalMs, float64(row.Calls))
		return row, err
	}, from, to, id, limit)
}

// queryBinSQL: a linha leva a hora do fim da janela de 5 min; no gráfico vale o
// começo dela (sem sair pela esquerda do trecho).
var queryBinSQL = binOf(`GREATEST(window_at - interval '5 minutes', $1::timestamptz)`)

// QueryTimeline soma a consulta por ponto do gráfico (só os pontos com dado).
func (r *Repository) QueryTimeline(ctx context.Context, from, to time.Time, bucket time.Duration, id int64) ([]QueryPoint, error) {
	from, to = detailBounds(from, to)
	q := `SELECT ` + queryBinSQL + ` AS at, sum(calls), sum(total_ms)
	FROM apm_query_windows
	WHERE query_id = $4 AND window_at > $1 AND window_at < $2
	GROUP BY at`
	return queryAll(ctx, r.db, "linha do tempo da consulta", q, func(rows pgx.Rows) (QueryPoint, error) {
		var p QueryPoint
		err := rows.Scan(&p.At, &p.Calls, &p.TotalMs)
		if p.Calls > 0 {
			avg := p.TotalMs / float64(p.Calls)
			p.AvgMs = &avg
		}
		return p, err
	}, from, to, bucket.Seconds(), id)
}
