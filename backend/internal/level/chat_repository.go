package level

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
)

type chatGrantResult struct {
	totalXP      int64
	voiceSeconds int64
	appliedXP    int64
	appliedBase  int64
	dailyXP      int64
}

func normalizeChatGrantPercent(percent int) int {
	if percent <= 0 {
		return 100
	}
	return percent
}

func chatGrantError(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	return err
}

// AddChatXP soma XP de chat respeitando o teto diário de XP base (no fuso de
// Brasília). Se a conta não existir ou o teto do dia já tiver sido atingido,
// retorna appliedXP == 0 sem erro.
func (r *Repository) AddChatXP(ctx context.Context, userID string, baseXP int64, percent int, day string, dailyCap int64) (chatGrantResult, error) {
	if baseXP <= 0 || dailyCap <= 0 {
		return chatGrantResult{}, nil
	}
	var res chatGrantResult
	err := r.db.QueryRow(
		ctx,
		`
		WITH current_state AS (
			SELECT
				u.id AS user_id,
				CASE
					WHEN ul.chat_xp_day = $4::date THEN COALESCE(ul.chat_xp_today, 0)
					ELSE 0
				END AS prev_today
			FROM users u
			LEFT JOIN user_levels ul ON ul.user_id = u.id
			WHERE u.id = $1::uuid
		),
		calc AS (
			SELECT
				user_id,
				prev_today,
				LEAST($2::bigint, GREATEST(0::bigint, $5::bigint - prev_today)) AS applied_base
			FROM current_state
		),
		scaled AS (
			SELECT
				user_id,
				prev_today,
				applied_base,
				CASE
					WHEN applied_base > 0 THEN ((applied_base * $3::bigint) + 50) / 100
					ELSE 0::bigint
				END AS applied_xp
			FROM calc
		),
		upserted AS (
			INSERT INTO user_levels (user_id, xp, voice_seconds, chat_xp_today, chat_xp_day)
			SELECT user_id, applied_xp, 0, applied_base, $4::date
			FROM scaled
			WHERE applied_base > 0
			ON CONFLICT (user_id) DO UPDATE SET
				xp = user_levels.xp + EXCLUDED.xp,
				chat_xp_today = CASE
					WHEN user_levels.chat_xp_day = $4::date THEN user_levels.chat_xp_today + EXCLUDED.chat_xp_today
					ELSE EXCLUDED.chat_xp_today
				END,
				chat_xp_day = $4::date,
				updated_at = NOW()
			RETURNING xp, voice_seconds, chat_xp_today
		)
		SELECT
			COALESCE(u.xp, ul.xp, 0),
			COALESCE(u.voice_seconds, ul.voice_seconds, 0),
			s.applied_xp,
			s.applied_base,
			COALESCE(u.chat_xp_today, s.prev_today)
		FROM scaled s
		LEFT JOIN upserted u ON TRUE
		LEFT JOIN user_levels ul ON ul.user_id = s.user_id
		`,
		userID, baseXP, normalizeChatGrantPercent(percent), day, dailyCap,
	).Scan(&res.totalXP, &res.voiceSeconds, &res.appliedXP, &res.appliedBase, &res.dailyXP)
	return res, chatGrantError(err)
}
