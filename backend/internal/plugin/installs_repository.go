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

// Uninstall apaga a instalação e o que o plugin guardou no servidor; as
// escolhas dos membros saem junto (ON DELETE CASCADE).
func (r *Repository) Uninstall(ctx context.Context, serverID, pluginID string) error {
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `DELETE FROM server_plugins WHERE server_id = $1 AND plugin_id = $2`, serverID, pluginID); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `DELETE FROM plugin_storage WHERE server_id = $1 AND plugin_id = $2`, serverID, pluginID)
		return err
	})
	if err != nil {
		return fmt.Errorf("plugin: desinstalar: %w", err)
	}
	return nil
}

// ListServer: instalados no servidor e no ar, com a escolha de userID. hosted
// falso (app antigo) deixa de fora os hospedados.
func (r *Repository) ListServer(ctx context.Context, serverID, userID string, hosted bool) ([]ServerPlugin, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+pluginCols+`, m.plugin_id IS NOT NULL, COALESCE(m.permissions, '{}')
		FROM server_plugins sp
		JOIN plugins p ON p.id = sp.plugin_id
		JOIN users u ON u.id = p.author_id
		LEFT JOIN member_plugins m
			ON m.server_id = sp.server_id AND m.plugin_id = sp.plugin_id AND m.user_id = $2
		WHERE sp.server_id = $1 AND `+liveSQL+` AND ($3 OR p.source = 'url')
		ORDER BY sp.installed_at, p.id LIMIT $4`, serverID, userID, hosted, maxListed)
	if err != nil {
		return nil, fmt.Errorf("plugin: listar do servidor: %w", err)
	}
	return pgx.CollectRows(rows, scanServerPlugin)
}

func scanServerPlugin(row pgx.CollectableRow) (ServerPlugin, error) {
	var s ServerPlugin
	err := row.Scan(append(pluginDest(&s.Plugin), &s.Enabled, &s.Granted)...)
	s.PanelURL = panelURL(s.Plugin)
	return s, err
}

// Choice é a escolha de um membro sobre um plugin do servidor.
type Choice struct {
	Enabled bool `json:"enabled"`
	// Permissions: o que a pessoa aceitou; nulo (app antigo) mantém o que havia.
	Permissions []string `json:"permissions"`
}

// SetEnabled liga (só se o plugin estiver instalado e no ar) ou desliga a
// escolha do membro. Fora dessas condições ligar não faz nada, sem erro.
func (r *Repository) SetEnabled(ctx context.Context, serverID, userID, pluginID string, c Choice) error {
	if !c.Enabled {
		return r.exec(ctx, "desligar", `
			DELETE FROM member_plugins WHERE server_id = $1 AND user_id = $2 AND plugin_id = $3`,
			serverID, userID, pluginID)
	}
	return r.exec(ctx, "ligar", `
		INSERT INTO member_plugins (server_id, user_id, plugin_id, permissions)
		SELECT sp.server_id, $2, sp.plugin_id,
			ARRAY(SELECT unnest(p.permissions) INTERSECT SELECT unnest($4::text[]))
		FROM server_plugins sp
		JOIN plugins p ON p.id = sp.plugin_id
		JOIN users u ON u.id = p.author_id
		WHERE sp.server_id = $1 AND sp.plugin_id = $3 AND `+liveSQL+`
			AND EXISTS (SELECT 1 FROM server_members sm WHERE sm.server_id = $1 AND sm.user_id = $2)
		ON CONFLICT (server_id, user_id, plugin_id) DO UPDATE
			SET permissions = CASE WHEN $4::text[] IS NULL THEN member_plugins.permissions ELSE EXCLUDED.permissions END`,
		serverID, userID, pluginID, c.Permissions)
}

// MemberServers: os servidores da pessoa e se cada um já tem o plugin.
func (r *Repository) MemberServers(ctx context.Context, userID, pluginID string) ([]Target, error) {
	rows, err := r.db.Query(ctx, `
		SELECT s.id::text, s.name, s.icon_url,
			EXISTS (SELECT 1 FROM server_plugins sp WHERE sp.server_id = s.id AND sp.plugin_id = $2)
		FROM server_members sm JOIN servers s ON s.id = sm.server_id
		WHERE sm.user_id = $1 ORDER BY lower(s.name), s.id LIMIT $3`, userID, pluginID, maxListed)
	if err != nil {
		return nil, fmt.Errorf("plugin: servidores da pessoa: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Target])
}
