package moderacao

import (
	"context"
	"errors"
	"fmt"
)

// DirectTarget: o que as travas da punição direta precisam saber da conta.
type DirectTarget struct {
	// Untouchable: bot, visitante de call ou conta apagada.
	Untouchable bool
	Suspended   bool
	Moderator   bool
}

// DirectTarget lê a conta (ErrNoTarget: não existe).
func (r *Repository) DirectTarget(ctx context.Context, userID string) (DirectTarget, error) {
	var t DirectTarget
	err := orNotFound("ler a conta", r.db.QueryRow(ctx, `
		SELECT is_bot OR is_guest OR NOT active, suspended_at IS NOT NULL,
			EXISTS (SELECT 1 FROM global_moderators g WHERE g.user_id = users.id)
		FROM users WHERE id = $1`, userID).Scan(&t.Untouchable, &t.Suspended, &t.Moderator))
	if errors.Is(err, ErrNotFound) {
		err = ErrNoTarget
	}
	return t, err
}

func (r *Repository) IsModerator(ctx context.Context, userID string) (bool, error) {
	var is bool
	err := r.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM global_moderators WHERE user_id = $1)`, userID).Scan(&is)
	if err != nil {
		return false, fmt.Errorf("ler o moderador global: %w", err)
	}
	return is, nil
}

// AddModerator: false = já era.
func (r *Repository) AddModerator(ctx context.Context, userID string) (bool, error) {
	return r.changeModerator(ctx, `INSERT INTO global_moderators (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, userID)
}

// RemoveModerator: false = não era.
func (r *Repository) RemoveModerator(ctx context.Context, userID string) (bool, error) {
	return r.changeModerator(ctx, `DELETE FROM global_moderators WHERE user_id = $1`, userID)
}

func (r *Repository) changeModerator(ctx context.Context, sql, userID string) (bool, error) {
	tag, err := r.db.Exec(ctx, sql, userID)
	if err != nil {
		return false, fmt.Errorf("mudar o moderador global: %w", err)
	}
	return tag.RowsAffected() == 1, nil
}
