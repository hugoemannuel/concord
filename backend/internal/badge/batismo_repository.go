package badge

import "context"

// GrantBatismo grava userID em badge_batismo (Padrinho do Nome). Quem já
// tem continua com a data de antes; ErrUserNotFound se a conta não existe.
func (r *Repository) GrantBatismo(ctx context.Context, userID string) error {
	var exists bool
	err := r.db.QueryRow(
		ctx,
		`
		WITH u AS (SELECT id FROM users WHERE id = $1),
		nova AS (
			INSERT INTO badge_batismo (user_id) SELECT id FROM u
			ON CONFLICT (user_id) DO NOTHING
		)
		SELECT EXISTS (SELECT 1 FROM u)
		`,
		userID,
	).Scan(&exists)
	if err != nil {
		return err
	}
	if !exists {
		return ErrUserNotFound
	}
	return nil
}
