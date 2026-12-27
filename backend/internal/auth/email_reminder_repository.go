package auth

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"
)

// ReminderCandidate é uma conta elegível ao lembrete diário de confirmação de e-mail.
type ReminderCandidate struct {
	UserID      string
	Email       string
	DisplayName string
}

const listUnverifiedForReminderSQL = `SELECT u.id::text, u.email, u.display_name
FROM users u
WHERE u.email_verified_at IS NULL
  AND NOT u.is_guest
  AND NOT u.is_bot
  AND u.active
  AND u.suspended_at IS NULL
  AND u.email <> ''
  AND u.created_at >= $1
  AND u.created_at <= $2
  AND NOT EXISTS (
	SELECT 1 FROM email_verification_reminders r WHERE r.user_id = u.id
  )
ORDER BY u.created_at ASC
LIMIT $3`

// ListUnverifiedForReminder lista contas reais, ativas, não suspensas e sem
// e-mail confirmado criadas entre createdFrom e createdTo que ainda não
// receberam o lembrete.
func (r *Repository) ListUnverifiedForReminder(ctx context.Context, createdFrom, createdTo time.Time, limit int) ([]ReminderCandidate, error) {
	rows, err := r.db.Query(ctx, listUnverifiedForReminderSQL, createdFrom, createdTo, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, scanReminderCandidate)
}

func scanReminderCandidate(row pgx.CollectableRow) (ReminderCandidate, error) {
	var c ReminderCandidate
	err := row.Scan(&c.UserID, &c.Email, &c.DisplayName)
	return c, err
}

// ClaimVerificationReminder registra o envio do lembrete antes de disparar o
// SMTP. Retorna false se o usuário já tiver recebido o lembrete.
func (r *Repository) ClaimVerificationReminder(ctx context.Context, userID string, sentAt time.Time) (bool, error) {
	tag, err := r.db.Exec(
		ctx,
		`INSERT INTO email_verification_reminders (user_id, sent_at)
		VALUES ($1::uuid, $2)
		ON CONFLICT (user_id) DO NOTHING`,
		userID, sentAt,
	)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() == 1, nil
}

// ReleaseVerificationReminder desfaz o registro quando o envio do e-mail falha,
// permitindo uma nova tentativa no ciclo diário seguinte.
func (r *Repository) ReleaseVerificationReminder(ctx context.Context, userID string) error {
	_, err := r.db.Exec(
		ctx,
		`DELETE FROM email_verification_reminders WHERE user_id = $1::uuid`,
		userID,
	)
	return err
}
