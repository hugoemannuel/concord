package ticket

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// errTaken: a pessoa já tem um ticket aberto com este bot neste servidor.
var errTaken = errors.New("ticket repetido")

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

func (r *Repository) text(ctx context.Context, what, sql string, args ...any) (string, error) {
	var s string
	err := r.db.QueryRow(ctx, sql, args...).Scan(&s)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return "", fmt.Errorf("%s: %w", what, err)
	}
	return s, nil
}

func (r *Repository) Name(ctx context.Context, botID, serverID, openerID string) (string, error) {
	return r.text(ctx, "ticket aberto", `
		SELECT c.name FROM bot_tickets t JOIN channels c ON c.id = t.channel_id
		WHERE t.bot_id = $1 AND t.server_id = $2 AND t.opener_id = $3`, botID, serverID, openerID)
}

func (r *Repository) ServerOf(ctx context.Context, botID, channelID string) (string, error) {
	return r.text(ctx, "ler o ticket", `SELECT server_id::text FROM bot_tickets WHERE channel_id = $1 AND bot_id = $2`, channelID, botID)
}

func (r *Repository) Count(ctx context.Context, botID, serverID string) (n int, err error) {
	err = r.db.QueryRow(ctx, `SELECT count(*) FROM bot_tickets WHERE bot_id = $1 AND server_id = $2`, botID, serverID).Scan(&n)
	return n, err
}

func (r *Repository) Add(ctx context.Context, channelID string, t Request) error {
	_, err := r.db.Exec(ctx, `INSERT INTO bot_tickets (channel_id, bot_id, server_id, opener_id) VALUES ($1, $2, $3, $4)`,
		channelID, t.BotID, t.ServerID, t.OpenerID)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		return errTaken
	}
	return err
}
