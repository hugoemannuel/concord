package auth

import "context"

// SetSuspended grava ou tira a suspensão. true = mudou (a conta existe e não
// estava no estado pedido).
func (r *Repository) SetSuspended(ctx context.Context, userID string, suspended bool) (bool, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE users SET suspended_at = CASE WHEN $2 THEN NOW() ELSE NULL END, updated_at = NOW()
		WHERE id = $1 AND (suspended_at IS NULL) = $2`, userID, suspended)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() == 1, nil
}

// suspendedErr: a leitura deu certo e a conta está suspensa vira
// ErrAccountSuspended; o resto passa como veio.
func suspendedErr(err error, suspended bool) error {
	if err == nil && suspended {
		return ErrAccountSuspended
	}
	return err
}
