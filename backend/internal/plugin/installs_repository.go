package plugin

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// Install é idempotente.
func (r *Repository) Install(ctx context.Context, serverID, pluginID, userID string) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO server_plugins (server_id, plugin_id, installed_by) VALUES ($1, $2, $3)
		ON CONFLICT DO NOTHING`, serverID, pluginID, userID)
	if err != nil {
		return fmt.Errorf("plugin: instalar: %w", err)
	}
	return nil
}

// Uninstall apaga a instalação; as escolhas dos membros saem junto (ON DELETE CASCADE).
func (r *Repository) Uninstall(ctx context.Context, serverID, pluginID string) error {
	_, err := r.db.Exec(ctx, `DELETE FROM server_plugins WHERE server_id = $1 AND plugin_id = $2`, serverID, pluginID)
	if err != nil {
		return fmt.Errorf("plugin: desinstalar: %w", err)
	}
	return nil
}

// ListServer: instalados no servidor e aprovados, com a escolha de userID.
func (r *Repository) ListServer(ctx context.Context, serverID, userID string) ([]ServerPlugin, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+pluginCols+`,
			EXISTS (SELECT 1 FROM member_plugins m
				WHERE m.server_id = sp.server_id AND m.plugin_id = sp.plugin_id AND m.user_id = $2)
		FROM server_plugins sp
		JOIN plugins p ON p.id = sp.plugin_id
		JOIN users u ON u.id = p.author_id
		WHERE sp.server_id = $1 AND p.status = 'approved'
		ORDER BY sp.installed_at, p.id`, serverID, userID)
	if err != nil {
		return nil, fmt.Errorf("plugin: listar do servidor: %w", err)
	}
	return pgx.CollectRows(rows, scanServerPlugin)
}

func scanServerPlugin(row pgx.CollectableRow) (ServerPlugin, error) {
	var s ServerPlugin
	err := row.Scan(&s.ID, &s.Name, &s.Description, &s.PanelURL, &s.Icon, &s.AuthorID, &s.AuthorUsername,
		&s.Status, &s.ReviewNote, &s.ReviewedBy, &s.CreatedAt, &s.UpdatedAt, &s.Enabled)
	return s, err
}

// SetEnabled liga (só se o plugin estiver instalado e aprovado) ou desliga a
// escolha do membro. Fora dessas condições ligar não faz nada, sem erro.
func (r *Repository) SetEnabled(ctx context.Context, serverID, userID, pluginID string, on bool) error {
	var err error
	if on {
		_, err = r.db.Exec(ctx, `
			INSERT INTO member_plugins (server_id, user_id, plugin_id)
			SELECT sp.server_id, $2, sp.plugin_id
			FROM server_plugins sp JOIN plugins p ON p.id = sp.plugin_id
			WHERE sp.server_id = $1 AND sp.plugin_id = $3 AND p.status = 'approved'
				AND EXISTS (SELECT 1 FROM server_members sm WHERE sm.server_id = $1 AND sm.user_id = $2)
			ON CONFLICT DO NOTHING`, serverID, userID, pluginID)
	} else {
		_, err = r.db.Exec(ctx, `
			DELETE FROM member_plugins WHERE server_id = $1 AND user_id = $2 AND plugin_id = $3`,
			serverID, userID, pluginID)
	}
	if err != nil {
		return fmt.Errorf("plugin: escolha do membro: %w", err)
	}
	return nil
}
