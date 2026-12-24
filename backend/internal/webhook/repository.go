package webhook

import (
	"context"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

const selectSQL = `
	SELECT w.id::text, c.server_id::text, w.channel_id::text, u.display_name, u.avatar_url, w.token,
		w.created_by::text, COALESCE(cu.display_name, ''), w.created_at, w.last_used_at
	FROM webhooks w
	JOIN users u ON u.id = w.id
	JOIN channels c ON c.id = w.channel_id
	LEFT JOIN users cu ON cu.id = w.created_by`

func scan(row pgx.CollectableRow) (Webhook, error) {
	var w Webhook
	var creatorID *string
	var creatorName string
	err := row.Scan(&w.ID, &w.ServerID, &w.ChannelID, &w.Name, &w.AvatarURL, &w.Token, &creatorID, &creatorName, &w.CreatedAt, &w.LastUsedAt)
	if creatorID != nil {
		w.CreatedBy = &Creator{ID: *creatorID, DisplayName: creatorName}
	}
	w.Path = "/api/webhooks/" + w.ID + "/" + w.Token
	return w, err
}

func (r *Repository) list(ctx context.Context, where string, arg any) ([]Webhook, error) {
	rows, err := r.db.Query(ctx, selectSQL+where, arg)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, scan)
}

func (r *Repository) Find(ctx context.Context, id string) (*Webhook, error) {
	found, err := r.list(ctx, ` WHERE w.id = $1`, id)
	if err != nil {
		return nil, err
	}
	if len(found) == 0 {
		return nil, ErrNotFound
	}
	return &found[0], nil
}

func (r *Repository) ListByChannel(ctx context.Context, channelID string) ([]Webhook, error) {
	return r.list(ctx, ` WHERE w.channel_id = $1 ORDER BY w.created_at, w.id LIMIT 100`, channelID)
}

func (r *Repository) ListByServer(ctx context.Context, serverID string) ([]Webhook, error) {
	return r.list(ctx, ` WHERE c.server_id = $1 ORDER BY c.position, w.created_at, w.id LIMIT 1000`, serverID)
}

// Create cria o webhook e o usuário escondido dele. O canal cheio dá ErrLimit.
func (r *Repository) Create(ctx context.Context, w Webhook) error {
	// 24 dos 32 dígitos do id: cabe nos 32 do username e não se repete.
	username := "webhook-" + strings.ReplaceAll(w.ID, "-", "")[:24]
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if err := reserveSlot(ctx, tx, w.ChannelID); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO users (id, username, display_name, email, password_hash, is_bot, bot_kind,
				friend_request_policy, allow_server_dms, show_in_rankings)
			VALUES ($1, $2::text, $3, $2::text || '@concord.invalid', '!', TRUE, 'webhook', 'nobody', FALSE, FALSE)`,
			w.ID, username, w.Name); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `INSERT INTO webhooks (id, channel_id, token, created_by) VALUES ($1, $2, $3, $4)`,
			w.ID, w.ChannelID, w.Token, w.CreatedBy.ID)
		return err
	})
}

// reserveSlot trava o canal (dois pedidos ao mesmo tempo não passam do limite) e
// confere se ainda cabe um webhook.
func reserveSlot(ctx context.Context, tx pgx.Tx, channelID string) error {
	if _, err := tx.Exec(ctx, `SELECT 1 FROM channels WHERE id = $1 FOR UPDATE`, channelID); err != nil {
		return err
	}
	var n int
	if err := tx.QueryRow(ctx, `SELECT count(*) FROM webhooks WHERE channel_id = $1`, channelID).Scan(&n); err != nil {
		return err
	}
	if n >= MaxPerChannel {
		return ErrLimit
	}
	return nil
}

// Update grava o nome e o canal.
func (r *Repository) Update(ctx context.Context, before *Webhook, name, channelID string) error {
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if channelID != before.ChannelID {
			if err := reserveSlot(ctx, tx, channelID); err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, `UPDATE webhooks SET channel_id = $2 WHERE id = $1`, before.ID, channelID); err != nil {
				return err
			}
		}
		_, err := tx.Exec(ctx, `UPDATE users SET display_name = $2, updated_at = NOW() WHERE id = $1`, before.ID, name)
		return err
	})
}

func (r *Repository) SetToken(ctx context.Context, id, token string) error {
	_, err := r.db.Exec(ctx, `UPDATE webhooks SET token = $2 WHERE id = $1`, id, token)
	return err
}

func (r *Repository) SetAvatar(ctx context.Context, id string, url *string) error {
	_, err := r.db.Exec(ctx, `UPDATE users SET avatar_url = $2, updated_at = NOW() WHERE id = $1`, id, url)
	return err
}

// Delete apaga o webhook. O usuário fica, com as mensagens que mandou; a faxina o
// leva quando não houver mais nenhuma.
func (r *Repository) Delete(ctx context.Context, id string) error {
	_, err := r.db.Exec(ctx, `DELETE FROM webhooks WHERE id = $1`, id)
	return err
}

// Touch marca o uso, no máximo uma vez por minuto.
func (r *Repository) Touch(ctx context.Context, id string) error {
	_, err := r.db.Exec(ctx, `
		UPDATE webhooks SET last_used_at = NOW()
		WHERE id = $1 AND (last_used_at IS NULL OR last_used_at < NOW() - INTERVAL '1 minute')`, id)
	return err
}

// PurgeUsers apaga os usuários de webhooks que já não existem e não têm mensagem
// nenhuma, e devolve as fotos deles.
func (r *Repository) PurgeUsers(ctx context.Context, limit int) ([]*string, error) {
	rows, err := r.db.Query(ctx, `
		DELETE FROM users WHERE id IN (
			SELECT u.id FROM users u
			WHERE u.bot_kind = 'webhook'
				AND NOT EXISTS (SELECT 1 FROM webhooks w WHERE w.id = u.id)
				AND NOT EXISTS (SELECT 1 FROM messages m WHERE m.author_id = u.id)
			LIMIT $1)
		RETURNING avatar_url`, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[*string])
}
