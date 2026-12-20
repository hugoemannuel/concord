package salinhasemjogo

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

// UserName: o nome que aparece nos posts e avisos.
func (r *Repository) UserName(ctx context.Context, userID string) (string, error) {
	var name string
	err := r.db.QueryRow(ctx, `SELECT COALESCE(display_name, '') FROM users WHERE id = $1`, userID).Scan(&name)
	return name, err
}

// PostTargets: os outros servidores participantes e o canal de cada um.
func (r *Repository) PostTargets(ctx context.Context, exceptServerID string) ([]PostTarget, error) {
	rows, err := r.db.Query(ctx, `
		SELECT id, salinhas_post_channel_id FROM servers
		WHERE salinhas_em_jogo AND id <> $1`, exceptServerID)
	if err != nil {
		return nil, fmt.Errorf("servidores participantes: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (PostTarget, error) {
		var t PostTarget
		err := row.Scan(&t.ServerID, &t.ChannelID)
		return t, err
	})
}

// PostChannel: o canal configurado do servidor (nil = padrão).
func (r *Repository) PostChannel(ctx context.Context, serverID string) (*string, error) {
	var ch *string
	err := r.db.QueryRow(ctx, `SELECT salinhas_post_channel_id FROM servers WHERE id = $1`, serverID).Scan(&ch)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	return ch, err
}

// SetPostChannel troca o canal dos convites (nil volta ao padrão).
func (r *Repository) SetPostChannel(ctx context.Context, serverID string, channelID *string) error {
	_, err := r.db.Exec(ctx, `UPDATE servers SET salinhas_post_channel_id = $2 WHERE id = $1`, serverID, channelID)
	return err
}

// DueReminders marca e devolve as partidas abertas que começam em até lead e
// ainda não tiveram o aviso. Marcar e ler no mesmo UPDATE: duas réplicas do
// varredor não mandam o aviso duas vezes.
func (r *Repository) DueReminders(ctx context.Context, now time.Time, lead time.Duration) ([]string, error) {
	rows, err := r.db.Query(ctx, `
		UPDATE sej_matches SET reminded_at = $1
		WHERE status = 'open' AND reminded_at IS NULL AND starts_at > $1 AND starts_at <= $1 + $2::interval
		RETURNING id`, now, lead.String())
	if err != nil {
		return nil, fmt.Errorf("lembretes: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
