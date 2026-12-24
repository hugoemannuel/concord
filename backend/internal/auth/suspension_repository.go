package auth

import (
	"context"

	"github.com/jackc/pgx/v5"
)

// Suspend grava a suspensão e encerra as sessões na mesma transação: não
// existe conta suspensa com sessão viva (nem se o banco falhar no meio).
// true = mudou (a conta existe e não estava suspensa).
func (r *Repository) Suspend(ctx context.Context, userID string) (bool, error) {
	changed := false
	err := r.inTx(ctx, func(tx pgx.Tx) error {
		var err error
		changed, err = suspendTx(ctx, tx, userID)
		return err
	})
	return changed && err == nil, err
}

func suspendTx(ctx context.Context, tx pgx.Tx, userID string) (bool, error) {
	tag, err := tx.Exec(ctx, `
		UPDATE users SET suspended_at = NOW(), updated_at = NOW()
		WHERE id = $1 AND suspended_at IS NULL`, userID)
	if err != nil || tag.RowsAffected() == 0 {
		return false, err
	}
	return true, revokeSessions(ctx, tx, userID)
}

// Unsuspend tira a suspensão. true = mudou (estava suspensa).
func (r *Repository) Unsuspend(ctx context.Context, userID string) (bool, error) {
	// A punição que nasceu de uma denúncia (ADR 0132) acaba junto: senão a
	// próxima suspensão mostraria o motivo e o prazo da antiga.
	tag, err := r.db.Exec(ctx, `
		WITH lifted AS (UPDATE account_punishments SET lifted_at = NOW() WHERE user_id = $1 AND lifted_at IS NULL)
		UPDATE users SET suspended_at = NULL, updated_at = NOW()
		WHERE id = $1 AND suspended_at IS NOT NULL`, userID)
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
