package moderacao

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

const punishmentColumns = `id, user_id, report_id, kind, reason, ends_at, servers, created_at, by_moderator`

func scanPunishment(row pgx.Row) (*Punishment, error) {
	var p Punishment
	var servers []byte
	if err := row.Scan(&p.ID, &p.UserID, &p.ReportID, &p.Kind, &p.Reason, &p.EndsAt, &servers, &p.CreatedAt, &p.ByModerator); err != nil {
		return nil, err
	}
	err := json.Unmarshal(servers, &p.Servers)
	return &p, err
}

// Active: a punição valendo da conta; nil = nenhuma.
func (r *Repository) Active(ctx context.Context, userID string) (*Punishment, error) {
	p, err := scanPunishment(r.db.QueryRow(ctx, `SELECT `+punishmentColumns+`
		FROM account_punishments WHERE user_id = $1 AND lifted_at IS NULL`, userID))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("ler a punição: %w", err)
	}
	return p, nil
}

// Punish troca a punição valendo (se houver) pela nova.
func (r *Repository) Punish(ctx context.Context, p Punishment) (string, error) {
	var id string
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `UPDATE account_punishments SET lifted_at = now() WHERE user_id = $1 AND lifted_at IS NULL`, p.UserID); err != nil {
			return err
		}
		return tx.QueryRow(ctx, `
			INSERT INTO account_punishments (user_id, report_id, kind, reason, ends_at, by_moderator) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
			p.UserID, p.ReportID, p.Kind, p.Reason, p.EndsAt, p.ByModerator).Scan(&id)
	})
	if err != nil {
		return "", fmt.Errorf("gravar a punição: %w", err)
	}
	return id, nil
}

func (r *Repository) SetOutcomes(ctx context.Context, id string, outcomes []ServerOutcome) error {
	raw, err := json.Marshal(outcomes)
	if err != nil {
		return err
	}
	_, err = r.db.Exec(ctx, `UPDATE account_punishments SET servers = $2 WHERE id = $1`, id, raw)
	return err
}

// Expired: as suspensões que já cumpriram o prazo.
func (r *Repository) Expired(ctx context.Context, now time.Time) ([]Punishment, error) {
	rows, err := r.db.Query(ctx, `SELECT `+punishmentColumns+`
		FROM account_punishments WHERE lifted_at IS NULL AND ends_at <= $1 LIMIT 100`, now)
	if err != nil {
		return nil, fmt.Errorf("listar suspensões vencidas: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Punishment, error) {
		p, err := scanPunishment(row)
		if err != nil {
			return Punishment{}, err
		}
		return *p, nil
	})
}
