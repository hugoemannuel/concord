package messagepurge

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"gin-quickstart/backend/internal/message"
)

// ErrRunning: a pessoa já tem uma limpeza em andamento.
var ErrRunning = errors.New("limpeza em andamento")

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// liveMine: mensagens da pessoa ($1) que ainda não estão na fila do apagador
// ($2 = agora), fora dos canais de sistema (lá não se apaga mensagem).
const liveMine = `m.author_id = $1
	AND (m.expires_at IS NULL OR m.expires_at > $2)
	AND (m.channel_id IS NULL OR m.channel_id NOT IN (SELECT id FROM channels WHERE is_system))`

// scopeFilter monta o WHERE do alcance; os argumentos começam em $1 = pessoa, $2 = agora.
func scopeFilter(userID string, s Scope, now time.Time) (string, []any) {
	where, args := liveMine, []any{userID, now}
	switch s.Where {
	case WhereDMs:
		where += ` AND m.conversation_id IS NOT NULL`
	case WhereDM:
		args = append(args, s.TargetID)
		where += fmt.Sprintf(` AND m.conversation_id = $%d`, len(args))
	case WhereServer:
		args = append(args, s.TargetID)
		where += fmt.Sprintf(` AND m.channel_id IN (SELECT id FROM channels WHERE server_id = $%d)`, len(args))
	}
	if cutoff := s.Cutoff(now); cutoff != nil {
		args = append(args, *cutoff)
		where += fmt.Sprintf(` AND m.created_at >= $%d`, len(args))
	}
	return where, args
}

// Count: quantas mensagens o alcance apagaria.
func (r *Repository) Count(ctx context.Context, userID string, s Scope, now time.Time) (int, error) {
	where, args := scopeFilter(userID, s, now)
	var n int
	err := r.db.QueryRow(ctx, `SELECT count(*) FROM messages m WHERE `+where, args...).Scan(&n)
	return n, err
}

// Remaining: quantas mensagens marcadas pela limpeza ainda não foram apagadas.
func (r *Repository) Remaining(ctx context.Context, userID string) (int, error) {
	return remaining(ctx, r.db, userID)
}

type querier interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

func remaining(ctx context.Context, q querier, userID string) (int, error) {
	var n int
	err := q.QueryRow(ctx, `SELECT count(*) FROM messages WHERE author_id = $1 AND expires_at = $2`, userID, message.PurgeMark).Scan(&n)
	return n, err
}

// Mark marca o alcance com message.PurgeMark, em lotes, numa transação com
// trava por pessoa: dois pedidos ao mesmo tempo não passam juntos.
func (r *Repository) Mark(ctx context.Context, userID string, s Scope, now time.Time, batch int) (MarkResult, error) {
	res := MarkResult{PerServer: map[string]int{}}
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return res, err
	}
	defer tx.Rollback(ctx)

	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended('message-purge:' || $1::text, 0))`, userID); err != nil {
		return res, err
	}
	if n, err := remaining(ctx, tx, userID); err != nil || n > 0 {
		return res, errors.Join(err, runningIf(n > 0))
	}
	for {
		n, err := markBatch(ctx, tx, userID, s, now, batch, res.PerServer)
		if err != nil {
			return res, err
		}
		res.Total += n
		if n < batch {
			break
		}
	}
	return res, tx.Commit(ctx)
}

func runningIf(yes bool) error {
	if yes {
		return ErrRunning
	}
	return nil
}

// markBatch marca até batch mensagens e soma por servidor (as de DM não entram no mapa).
func markBatch(ctx context.Context, tx pgx.Tx, userID string, s Scope, now time.Time, batch int, perServer map[string]int) (int, error) {
	where, args := scopeFilter(userID, s, now)
	args = append(args, batch, message.PurgeMark)
	sql := fmt.Sprintf(`
		WITH pick AS (SELECT m.id FROM messages m WHERE %s LIMIT $%d),
		upd AS (
			UPDATE messages SET expires_at = $%d FROM pick WHERE messages.id = pick.id
			RETURNING messages.channel_id
		)
		SELECT COALESCE(c.server_id::text, ''), count(*) FROM upd
		LEFT JOIN channels c ON c.id = upd.channel_id
		GROUP BY 1`, where, len(args)-1, len(args))
	rows, err := tx.Query(ctx, sql, args...)
	if err != nil {
		return 0, err
	}
	defer rows.Close()
	total := 0
	for rows.Next() {
		var serverID string
		var n int
		if err := rows.Scan(&serverID, &n); err != nil {
			return 0, err
		}
		total += n
		if serverID != "" {
			perServer[serverID] += n
		}
	}
	return total, rows.Err()
}

const targetServersSQL = `
	WITH mine AS (
		SELECT DISTINCT ch.server_id FROM messages m
		JOIN channels ch ON ch.id = m.channel_id
		WHERE ` + liveMine + `
	)
	SELECT s.id::text, s.name, s.icon_url,
		NOT EXISTS (SELECT 1 FROM server_members sm WHERE sm.server_id = s.id AND sm.user_id = $1) AS left_server
	FROM servers s JOIN mine ON mine.server_id = s.id
	ORDER BY left_server, lower(s.name)`

// O nome de uma DM é o da outra pessoa; o de um grupo sem nome, os participantes.
const targetDMsSQL = `
	WITH mine AS (
		SELECT DISTINCT m.conversation_id FROM messages m
		WHERE m.conversation_id IS NOT NULL AND ` + liveMine + `
	), named AS (
		SELECT c.id, c.type = 'group' AS is_group,
			CASE WHEN c.type = 'group' THEN COALESCE(NULLIF(c.name, ''),
				(SELECT string_agg(COALESCE(NULLIF(u.display_name, ''), u.username), ', ' ORDER BY u.username)
				 FROM conversation_members cm JOIN users u ON u.id = cm.user_id
				 WHERE cm.conversation_id = c.id AND cm.user_id <> $1), '')
			ELSE (SELECT COALESCE(NULLIF(u.display_name, ''), u.username) FROM users u
				WHERE u.id = CASE WHEN c.user_a_id = $1 THEN c.user_b_id ELSE c.user_a_id END)
			END AS name,
			CASE WHEN c.type = 'group' THEN c.icon_url
			ELSE (SELECT u.avatar_url FROM users u
				WHERE u.id = CASE WHEN c.user_a_id = $1 THEN c.user_b_id ELSE c.user_a_id END)
			END AS icon_url
		FROM conversations c JOIN mine ON mine.conversation_id = c.id
	)
	SELECT id::text, COALESCE(name, ''), icon_url, is_group FROM named ORDER BY lower(COALESCE(name, ''))`

// Targets: servidores (inclusive os que a pessoa saiu) e conversas em que ela
// tem mensagens que a limpeza pode apagar.
func (r *Repository) Targets(ctx context.Context, userID string, now time.Time) (Targets, error) {
	out := Targets{Servers: []Target{}, DMs: []Target{}}
	servers, err := r.db.Query(ctx, targetServersSQL, userID, now)
	if err != nil {
		return out, err
	}
	out.Servers, err = pgx.CollectRows(servers, func(row pgx.CollectableRow) (Target, error) {
		var t Target
		return t, row.Scan(&t.ID, &t.Name, &t.IconURL, &t.Left)
	})
	if err != nil {
		return out, err
	}
	dms, err := r.db.Query(ctx, targetDMsSQL, userID, now)
	if err != nil {
		return out, err
	}
	out.DMs, err = pgx.CollectRows(dms, func(row pgx.CollectableRow) (Target, error) {
		var t Target
		return t, row.Scan(&t.ID, &t.Name, &t.IconURL, &t.IsGroup)
	})
	return out, err
}
