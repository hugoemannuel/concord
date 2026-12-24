package retrospectiva

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// spansSQL: o trecho de cada participação dentro do período ($2 a $3). Quem
// não tem saída gravada numa call encerrada saiu quando ela acabou. A linha
// guarda só a última entrada (voltar à mesma call recomeça a contagem), então
// a soma pode ficar abaixo do real; por isso ela é comparada com o contador
// do nível.
const spansSQL = `
	SELECT cp.user_id, cp.call_id, c.type, GREATEST(cp.joined_at, $2::timestamptz) AS start_at,
		LEAST(cp.left_at, c.ended_at, $3::timestamptz) AS end_at
	FROM call_participants cp JOIN calls c ON c.id = cp.call_id`

// Voice: o tempo somado e a participação mais longa, em segundos.
func (r *Repository) Voice(ctx context.Context, userID string, p period) (total, longest int64, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT COALESCE(SUM(s), 0)::bigint, COALESCE(MAX(s), 0)::bigint FROM (
			SELECT EXTRACT(EPOCH FROM end_at - start_at) AS s
			FROM (`+spansSQL+` WHERE cp.user_id = $1) x WHERE end_at > start_at
		) y`, userID, p.From, p.To).Scan(&total, &longest)
	if err != nil {
		return 0, 0, fmt.Errorf("retrospectiva, call: %w", err)
	}
	return total, longest, nil
}

// sharedSQL: quanto tempo cada pessoa passou na mesma call que $1.
const sharedSQL = `
	WITH minhas AS (` + spansSQL + ` WHERE cp.user_id = $1), junto AS (
		SELECT cp.user_id, m.type, EXTRACT(EPOCH FROM
			LEAST(cp.left_at, c.ended_at, m.end_at) - GREATEST(cp.joined_at, m.start_at)) AS s
		FROM minhas m
		JOIN calls c ON c.id = m.call_id
		JOIN call_participants cp ON cp.call_id = m.call_id AND cp.user_id <> $1
		WHERE m.end_at > m.start_at
	)`

// People: com quantas pessoas diferentes ela esteve em call (sem bot nem visitante).
func (r *Repository) People(ctx context.Context, userID string, p period) (n int, err error) {
	err = r.db.QueryRow(ctx, sharedSQL+`
		SELECT COUNT(DISTINCT j.user_id)::int FROM junto j JOIN users u ON u.id = j.user_id
		WHERE j.s > 0 AND NOT u.is_bot AND NOT u.is_guest`, userID, p.From, p.To).Scan(&n)
	if err != nil {
		return 0, fmt.Errorf("retrospectiva, pessoas: %w", err)
	}
	return n, nil
}

// Companion: quem mais esteve com ela nos canais de voz (as calls de DM e de
// grupo não entram: delas nada sai além da contagem). Fica de fora quem se
// ocultou dos ranks, quem bloqueou ou foi bloqueado e a conta desativada.
func (r *Repository) Companion(ctx context.Context, userID string, p period) (*Companion, error) {
	var c Companion
	err := r.db.QueryRow(ctx, sharedSQL+`
		SELECT u.display_name, u.avatar_url, SUM(j.s)::bigint
		FROM junto j JOIN users u ON u.id = j.user_id
		WHERE j.s > 0 AND j.type = 'channel' AND NOT u.is_bot AND NOT u.is_guest
		  AND u.active AND u.suspended_at IS NULL AND u.show_in_rankings
		  AND NOT EXISTS (SELECT 1 FROM user_blocks b
			WHERE (b.blocker_id = $1 AND b.blocked_id = u.id) OR (b.blocker_id = u.id AND b.blocked_id = $1))
		GROUP BY u.id ORDER BY SUM(j.s) DESC, u.id LIMIT 1`, userID, p.From, p.To).
		Scan(&c.Name, &c.AvatarURL, &c.Seconds)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("retrospectiva, companhia: %w", err)
	}
	return &c, nil
}

// RecentLives: as lives que a telemetria ainda guarda (14 dias) no período.
func (r *Repository) RecentLives(ctx context.Context, userID string, p period) (n int, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT COUNT(*)::int FROM live_sessions
		WHERE user_id = $1 AND kind = 'transmite' AND started_at >= $2 AND started_at < $3`, userID, p.From, p.To).Scan(&n)
	if err != nil {
		return 0, fmt.Errorf("retrospectiva, lives: %w", err)
	}
	return n, nil
}
