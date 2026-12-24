package botapp

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
)

// lockServer trava o servidor e recusa acima do limite de bots. Roda na
// transação da instalação, com o bot já gravado como membro.
func lockServer(ctx context.Context, tx pgx.Tx, serverID string) error {
	count, err := lockAndCount(ctx, tx, `SELECT 1 FROM servers WHERE id = $1 FOR NO KEY UPDATE`, `SELECT count(*) FROM bot_installs WHERE server_id = $1`, serverID)
	if err != nil {
		return err
	}
	if count >= MaxPerServer {
		return ErrServerFull
	}
	return nil
}

const upsertInstall = `
	INSERT INTO bot_installs (server_id, bot_id, installed_by, reads_messages) VALUES ($1, $2, $3, $4)
	ON CONFLICT (server_id, bot_id) DO UPDATE SET installed_by = EXCLUDED.installed_by, reads_messages = EXCLUDED.reads_messages`

func insertInstall(ctx context.Context, tx pgx.Tx, serverID, botID, actorID string, reads bool) error {
	_, err := tx.Exec(ctx, upsertInstall, serverID, botID, actorID, reads)
	return err
}

// SetInstall grava o aceite novo de um bot que já está no servidor. Quem instalou
// continua o mesmo.
func (r *Repository) SetInstall(ctx context.Context, serverID, botID, actorID string, reads bool) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO bot_installs (server_id, bot_id, installed_by, reads_messages) VALUES ($1, $2, $3, $4)
		ON CONFLICT (server_id, bot_id) DO UPDATE SET reads_messages = EXCLUDED.reads_messages`, serverID, botID, actorID, reads)
	return err
}

// Installed: os bots do servidor.
func (r *Repository) Installed(ctx context.Context, serverID string) ([]Installed, error) {
	rows, err := r.db.Query(ctx, `
		SELECT i.bot_id::text, u.username, u.display_name, u.avatar_url, u.banner_url, u.banner_color, u.bio,
			b.description, b.reads_messages, b.default_permissions, b.listing = 'approved',
			(SELECT count(*) FROM bot_installs n WHERE n.bot_id = b.user_id), b.created_at,
			b.visibility, o.id::text, o.display_name,
			r.id::text, COALESCE(r.permissions, 0), i.reads_messages AND b.reads_messages, i.installed_by::text, i.created_at
		FROM bot_installs i JOIN bots b ON b.user_id = i.bot_id JOIN users u ON u.id = i.bot_id LEFT JOIN users o ON o.id = b.owner_id
		LEFT JOIN roles r ON r.server_id = i.server_id AND r.bot_id = i.bot_id
		WHERE i.server_id = $1 ORDER BY i.created_at LIMIT $2`, serverID, MaxPerServer)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Installed, error) {
		var i Installed
		var ownerID, ownerName *string
		b := &i.Bot
		err := row.Scan(&b.ID, &b.Username, &b.Name, &b.AvatarURL, &b.BannerURL, &b.AccentColor, &b.Bio,
			&b.Description, &b.ReadsMessages, &b.DefaultPermissions, &b.Verified, &b.ServerCount, &b.CreatedAt,
			&b.Visibility, &ownerID, &ownerName,
			&i.RoleID, &i.Permissions, &i.ReadsMessages, &i.InstalledBy, &i.InstalledAt)
		b.Owner = ownerOf(ownerID, ownerName)
		return i, err
	})
}

// Servers: onde o bot está.
func (r *Repository) Servers(ctx context.Context, botID string) ([]BotServer, error) {
	rows, err := r.db.Query(ctx, `
		SELECT s.id::text, s.name, COALESCE(s.icon_url, ''), s.owner_id::text, COALESCE(r.permissions, 0), i.reads_messages AND b.reads_messages, COALESCE(r.id::text, '')
		FROM bot_installs i JOIN bots b ON b.user_id = i.bot_id JOIN servers s ON s.id = i.server_id
		LEFT JOIN roles r ON r.server_id = i.server_id AND r.bot_id = i.bot_id
		WHERE i.bot_id = $1 ORDER BY i.created_at, s.id LIMIT 1000`, botID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (BotServer, error) {
		var s BotServer
		err := row.Scan(&s.ID, &s.Name, &s.IconURL, &s.OwnerID, &s.Permissions, &s.ReadsMessages, &s.roleID)
		return s, err
	})
}

// Reads: o bot pediu para ler as mensagens e este servidor aceitou.
func (r *Repository) Reads(ctx context.Context, botID, serverID string) (bool, error) {
	var reads bool
	err := r.db.QueryRow(ctx, `
		SELECT i.reads_messages AND b.reads_messages FROM bot_installs i JOIN bots b ON b.user_id = i.bot_id
		WHERE i.bot_id::text = $1 AND i.server_id::text = $2`, botID, serverID).Scan(&reads)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	return reads, err
}

// AllInstalls: servidor -> bots, para o barramento de eventos.
func (r *Repository) AllInstalls(ctx context.Context) (map[string][]string, error) {
	rows, err := r.db.Query(ctx, `SELECT server_id::text, bot_id::text FROM bot_installs ORDER BY created_at`)
	if err != nil {
		return nil, err
	}
	installs := map[string][]string{}
	var serverID, botID string
	_, err = pgx.ForEachRow(rows, []any{&serverID, &botID}, func() error {
		installs[serverID] = append(installs[serverID], botID)
		return nil
	})
	return installs, err
}
