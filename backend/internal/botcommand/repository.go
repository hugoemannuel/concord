package botcommand

import (
	"context"
	"encoding/json"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// Set troca a lista de uma origem.
func (r *Repository) Set(ctx context.Context, botID string, from Source, commands []Command) error {
	raw, err := json.Marshal(commands)
	if err != nil {
		return err
	}
	_, err = r.db.Exec(ctx, `
		INSERT INTO bot_commands (bot_id, source, commands) VALUES ($1, $2, $3)
		ON CONFLICT (bot_id, source) DO UPDATE SET commands = EXCLUDED.commands, updated_at = now()`, botID, from, raw)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23503" {
		return ErrNotFound // o bot foi apagado
	}
	return err
}

// Get é a lista de uma origem (vazia se nunca gravou).
func (r *Repository) Get(ctx context.Context, botID string, from Source) ([]Command, error) {
	commands := []Command{}
	err := r.db.QueryRow(ctx, `SELECT commands FROM bot_commands WHERE bot_id = $1 AND source = $2`, botID, from).Scan(&commands)
	if errors.Is(err, pgx.ErrNoRows) {
		return commands, nil
	}
	return commands, err
}

// botsWith: os bots ativos (o dono também) e as listas deles; as regras vêm antes.
const botsWith = `
	SELECT u.id::text, u.username, u.display_name, u.avatar_url, c.commands
	FROM bot_commands c JOIN bots b ON b.user_id = c.bot_id
	JOIN users u ON u.id = b.user_id JOIN users o ON o.id = b.owner_id
	WHERE u.suspended_at IS NULL AND o.suspended_at IS NULL AND o.active AND c.commands <> '[]'::jsonb AND `

const botsOrder = ` ORDER BY lower(u.display_name), u.id, c.source DESC`

// InServer: os bots instalados no servidor que têm comandos.
func (r *Repository) InServer(ctx context.Context, serverID string) ([]Bot, error) {
	return r.bots(ctx, botsWith+`c.bot_id IN (SELECT bot_id FROM bot_installs WHERE server_id = $1)`+botsOrder, serverID)
}

// Among: destes usuários, os que são bots com comandos.
func (r *Repository) Among(ctx context.Context, userIDs []string) ([]Bot, error) {
	return r.bots(ctx, botsWith+`c.bot_id = ANY($1::uuid[])`+botsOrder, userIDs)
}

func (r *Repository) bots(ctx context.Context, sql string, arg any) ([]Bot, error) {
	rows, err := r.db.Query(ctx, sql, arg)
	if err != nil {
		return nil, err
	}
	bots := []Bot{}
	var b Bot
	_, err = pgx.ForEachRow(rows, []any{&b.ID, &b.Username, &b.DisplayName, &b.AvatarURL, &b.Commands}, func() error {
		if last := len(bots) - 1; last >= 0 && bots[last].ID == b.ID {
			bots[last].Commands = merge(bots[last].Commands, b.Commands)
		} else {
			bots = append(bots, b)
		}
		b = Bot{}
		return nil
	})
	return bots, err
}
