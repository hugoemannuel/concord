package agenda

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"
)

const reminderColumns = `t.id::text, t.user_id::text, t.message_id::text, t.remind_at, t.fired_at, t.seen_at`

func scanReminder(row pgx.CollectableRow) (Reminder, error) {
	var m Reminder
	err := row.Scan(&m.ID, &m.userID, &m.MessageID, &m.RemindAt, &m.FiredAt, &m.SeenAt)
	return m, err
}

// ListReminders: os lembretes da pessoa, na ordem em que avisam. No
// teto da lista, entram primeiro os pendentes e os avisos ainda não vistos.
func (r *Repository) ListReminders(ctx context.Context, userID string) ([]Reminder, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+reminderColumns+`
		FROM (SELECT * FROM message_reminders WHERE user_id = $1
			ORDER BY fired_at IS NOT NULL, seen_at IS NOT NULL, remind_at DESC LIMIT $2) t
		ORDER BY t.remind_at, t.id`, userID, listLimit)
	return collect(rows, err, scanReminder)
}

// SetReminder cria o lembrete da mensagem ou muda o que já existe (o que já
// avisou volta a esperar). Com max pendentes dá ErrFull.
func (r *Repository) SetReminder(ctx context.Context, id, userID, messageID string, at time.Time, max int) error {
	ok, err := r.affected(ctx, `
		INSERT INTO message_reminders (id, user_id, message_id, remind_at)
		SELECT $1::uuid, $2::uuid, $3::uuid, $4::timestamptz
		WHERE (SELECT COUNT(*) FROM message_reminders
			WHERE user_id = $2::uuid AND fired_at IS NULL AND message_id IS DISTINCT FROM $3::uuid) < $5::int
		ON CONFLICT (user_id, message_id) DO UPDATE
		SET remind_at = EXCLUDED.remind_at, fired_at = NULL, pushed_at = NULL, seen_at = NULL`,
		id, userID, messageID, at, max)
	if err == nil && !ok {
		return ErrFull
	}
	return err
}

// MoveReminder muda o horário pelo id (serve mesmo sem a mensagem).
func (r *Repository) MoveReminder(ctx context.Context, userID, id string, at time.Time, max int) error {
	ok, err := r.affected(ctx, `
		UPDATE message_reminders SET remind_at = $3, fired_at = NULL, pushed_at = NULL, seen_at = NULL
		WHERE id = $1 AND user_id = $2
		  AND (SELECT COUNT(*) FROM message_reminders o WHERE o.user_id = $2 AND o.fired_at IS NULL AND o.id <> $1) < $4::int`,
		id, userID, at, max)
	if err != nil || ok {
		return err
	}
	return r.reminderMissing(ctx, userID, id)
}

// reminderMissing: por que o lembrete não mudou (não existe ou não coube).
func (r *Repository) reminderMissing(ctx context.Context, userID, id string) error {
	found, err := r.affected(ctx, `SELECT 1 FROM message_reminders WHERE id = $1 AND user_id = $2`, id, userID)
	switch {
	case err != nil:
		return err
	case found:
		return ErrFull
	}
	return ErrNotFound
}

// DeleteReminder apaga o lembrete (o que não existe não é erro).
func (r *Repository) DeleteReminder(ctx context.Context, userID, id string) error {
	_, err := r.db.Exec(ctx, `DELETE FROM message_reminders WHERE id = $1 AND user_id = $2`, id, userID)
	return err
}

// FireDue marca os que chegaram na hora e devolve de quem são.
func (r *Repository) FireDue(ctx context.Context, now time.Time, limit int) ([]string, error) {
	rows, err := r.db.Query(ctx, `
		WITH due AS (
			UPDATE message_reminders SET fired_at = $1
			WHERE id IN (
				SELECT id FROM message_reminders WHERE fired_at IS NULL AND remind_at <= $1
				ORDER BY remind_at LIMIT $2 FOR UPDATE SKIP LOCKED)
			RETURNING user_id)
		SELECT DISTINCT user_id::text FROM due`, now, limit)
	return collect(rows, err, pgx.RowTo[string])
}

// ClaimReminderNotices reserva os avisos que ainda não foram para o celular de
// quem não está em Não perturbe.
func (r *Repository) ClaimReminderNotices(ctx context.Context, now time.Time, limit int) ([]Reminder, error) {
	rows, err := r.db.Query(ctx, `
		UPDATE message_reminders t SET pushed_at = $1
		WHERE t.id IN (
			SELECT t.id FROM message_reminders t
			WHERE t.fired_at IS NOT NULL AND t.pushed_at IS NULL AND t.seen_at IS NULL AND `+canBeNotified+`
			ORDER BY t.fired_at LIMIT $2 FOR UPDATE SKIP LOCKED)
		RETURNING `+reminderColumns, now, limit)
	return collect(rows, err, scanReminder)
}

// SeeReminders marca os avisos como vistos (sem ids, todos); true = havia algum novo.
func (r *Repository) SeeReminders(ctx context.Context, userID string, ids []string, now time.Time) (bool, error) {
	return r.affected(ctx, `
		UPDATE message_reminders SET seen_at = $3
		WHERE user_id = $1 AND fired_at IS NOT NULL AND seen_at IS NULL
		  AND (cardinality($2::uuid[]) = 0 OR id = ANY($2::uuid[]))`, userID, ids, now)
}
