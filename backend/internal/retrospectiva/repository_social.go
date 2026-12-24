package retrospectiva

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// ReactionsGiven: quantas a pessoa deu e o emoji que mais usou.
func (r *Repository) ReactionsGiven(ctx context.Context, userID string, p period) (total int, favorite *Favorite, err error) {
	rows, _ := r.db.Query(ctx, `
		SELECT emoji, COUNT(*)::int, SUM(COUNT(*)) OVER ()::int FROM message_reactions
		WHERE user_id = $1 AND created_at >= $2 AND created_at < $3
		GROUP BY emoji ORDER BY 2 DESC, MAX(created_at) DESC LIMIT 1`, userID, p.From, p.To)
	var f Favorite
	_, err = pgx.ForEachRow(rows, []any{&f.Emoji, &f.Count, &total}, func() error {
		favorite = &f
		return nil
	})
	if err != nil {
		return 0, nil, fmt.Errorf("retrospectiva, reações dadas: %w", err)
	}
	return total, favorite, nil
}

// ReactionsReceived: as que os outros puseram nas mensagens dela no ano.
func (r *Repository) ReactionsReceived(ctx context.Context, userID string, p period) (n int, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT COUNT(*)::int FROM messages m JOIN message_reactions x ON x.message_id = m.id
		WHERE m.author_id = $1 AND m.created_at >= $2 AND m.created_at < $3 AND m.system_kind IS NULL
		  AND x.user_id <> $1 AND x.created_at < $3`, userID, p.From, p.To).Scan(&n)
	if err != nil {
		return 0, fmt.Errorf("retrospectiva, reações recebidas: %w", err)
	}
	return n, nil
}

// Friends: amizades aceitas no período que ainda existem (sem bot).
func (r *Repository) Friends(ctx context.Context, userID string, p period) (n int, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT COUNT(*)::int FROM friendships f
		JOIN users u ON u.id = CASE WHEN f.requester_id = $1 THEN f.addressee_id ELSE f.requester_id END
		WHERE $1 IN (f.requester_id, f.addressee_id) AND f.status = 'accepted'
		  AND f.updated_at >= $2 AND f.updated_at < $3 AND NOT u.is_bot`, userID, p.From, p.To).Scan(&n)
	if err != nil {
		return 0, fmt.Errorf("retrospectiva, amigos: %w", err)
	}
	return n, nil
}

// Distributions: os números de todo mundo, para as posições. É a única
// consulta que olha a comunidade inteira; o Service a guarda para todos.
func (r *Repository) Distributions(ctx context.Context, p period) (map[string]distribution, error) {
	rows, _ := r.db.Query(ctx, `
		SELECT x.metric, x.n FROM (
			SELECT '`+MetricMessages+`' AS metric, author_id AS user_id, COUNT(*) AS n FROM messages
			WHERE created_at >= $2 AND created_at < $3 AND system_kind IS NULL GROUP BY author_id
			UNION ALL
			SELECT '`+MetricReactions+`', user_id, COUNT(*) FROM message_reactions
			WHERE created_at >= $2 AND created_at < $3 GROUP BY user_id
			UNION ALL
			SELECT '`+MetricVoice+`', c.user_id, GREATEST(c.voice_seconds, COALESCE(v.s, 0)::bigint)
			FROM (`+countersSQL+`) c LEFT JOIN (
				SELECT user_id, SUM(EXTRACT(EPOCH FROM end_at - start_at)) AS s
				FROM (`+spansSQL+`) t WHERE end_at > start_at GROUP BY user_id
			) v ON v.user_id = c.user_id
		) x JOIN users u ON u.id = x.user_id
		WHERE x.n > 0 AND u.active AND NOT u.is_bot AND NOT u.is_guest`, Year, p.From, p.To)
	values := map[string][]int64{}
	var metric string
	var n int64
	_, err := pgx.ForEachRow(rows, []any{&metric, &n}, func() error {
		values[metric] = append(values[metric], n)
		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("retrospectiva, posições: %w", err)
	}
	out := make(map[string]distribution, len(values))
	for m, v := range values {
		out[m] = newDistribution(v)
	}
	return out, nil
}
