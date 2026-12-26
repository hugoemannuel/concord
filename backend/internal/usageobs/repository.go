package usageobs

import (
	"context"
	"fmt"
	"time"

	"gin-quickstart/backend/internal/accountdeletion"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// people: gente de verdade. Fora da conta: bots, visitantes e o "Usuário
// removido", dono das mensagens de contas excluídas.
const people = `(SELECT id, created_at FROM users
	WHERE NOT is_bot AND NOT is_guest AND id <> '` + accountdeletion.DeletedUserID + `')`

// Repository guarda a contagem por pessoa e dia (usage_people e usage_presence).
type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

const addUsesSQL = `INSERT INTO usage_people (day, feature, user_id, times)
	SELECT n.day, n.feature, n.user_id, n.times
	FROM unnest($1::date[], $2::text[], $3::uuid[], $4::int[]) AS n (day, feature, user_id, times)
	JOIN ` + people + ` p ON p.id = n.user_id
	ON CONFLICT (day, feature, user_id)
	DO UPDATE SET times = LEAST(usage_people.times::bigint + EXCLUDED.times, 1000000)::int`

// AddUses soma o que o servidor contou.
func (r *Repository) AddUses(ctx context.Context, uses map[Use]int) error {
	if _, err := r.db.Exec(ctx, addUsesSQL, columns(uses)...); err != nil {
		return fmt.Errorf("somar usos: %w", err)
	}
	return nil
}

// columns: o mapa em colunas, para um INSERT só.
func columns(uses map[Use]int) []any {
	var (
		days            []time.Time
		features, users []string
		times           []int32
	)
	for u, n := range uses {
		days, features = append(days, u.Day), append(features, u.Feature)
		users, times = append(users, u.UserID), append(times, int32(n))
	}
	return []any{days, features, users, times}
}

// SaveReport soma um envio do app. Quem mandou algum uso esteve no app, mesmo
// que não tenha completado um minuto.
func (r *Repository) SaveReport(ctx context.Context, userID string, day time.Time, rep Report) error {
	uses := make(map[Use]int, len(rep.Uses))
	for feature, times := range rep.Uses {
		uses[Use{UserID: userID, Day: day, Feature: feature}] = times
	}
	minutes := rep.Minutes
	if len(uses) > 0 {
		minutes = max(minutes, 1)
	}
	if minutes == 0 {
		return nil
	}
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `INSERT INTO usage_presence (day, user_id, platform, app_version, minutes)
			SELECT $1, p.id, $3, $4, $5 FROM `+people+` p WHERE p.id = $2
			ON CONFLICT (day, user_id, platform)
			DO UPDATE SET minutes = LEAST(usage_presence.minutes + EXCLUDED.minutes, 1440), app_version = EXCLUDED.app_version`,
			day, userID, rep.Platform, rep.AppVersion, minutes); err != nil {
			return fmt.Errorf("somar minutos: %w", err)
		}
		if len(uses) == 0 {
			return nil
		}
		if _, err := tx.Exec(ctx, addUsesSQL, columns(uses)...); err != nil {
			return fmt.Errorf("somar usos do app: %w", err)
		}
		return nil
	})
}
