package plugin

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// SeesPlugin: o plugin está instalado num servidor em que a pessoa está.
func (r *Repository) SeesPlugin(ctx context.Context, userID, pluginID string) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM server_plugins sp
			JOIN server_members sm ON sm.server_id = sp.server_id AND sm.user_id = $1
			WHERE sp.plugin_id = $2)`, userID, pluginID).Scan(&ok)
	if err != nil {
		return false, fmt.Errorf("plugin: conferir quem vê: %w", err)
	}
	return ok, nil
}

// CreateReport grava a denúncia com a versão que estava no ar.
func (r *Repository) CreateReport(ctx context.Context, p Plugin, userID string, in ReportInput) error {
	tag, err := r.db.Exec(ctx, `
		INSERT INTO plugin_reports (plugin_id, reporter_id, version, reason, details)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (plugin_id, reporter_id) WHERE resolved_at IS NULL DO NOTHING`,
		p.ID, userID, p.LiveVersion, in.Reason, in.Details)
	if err != nil {
		return fmt.Errorf("plugin: denunciar: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrAlreadyReported
	}
	return nil
}

// OpenReports: da mais antiga para a mais nova.
func (r *Repository) OpenReports(ctx context.Context) ([]Report, error) {
	rows, err := r.db.Query(ctx, `
		SELECT r.id::text, r.plugin_id::text, p.name, r.version, r.reason, r.details, u.username, r.created_at
		FROM plugin_reports r JOIN plugins p ON p.id = r.plugin_id JOIN users u ON u.id = r.reporter_id
		WHERE r.resolved_at IS NULL ORDER BY r.created_at, r.id LIMIT $1`, maxListed)
	if err != nil {
		return nil, fmt.Errorf("plugin: denúncias: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Report])
}

func (r *Repository) ResolveReports(ctx context.Context, pluginID, userID string) error {
	return r.exec(ctx, "fechar denúncias", `
		UPDATE plugin_reports SET resolved_at = NOW(), resolved_by = $2
		WHERE plugin_id = $1 AND resolved_at IS NULL`, pluginID, userID)
}
