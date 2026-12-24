package plugin

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Repository é o único lugar com o SQL dos plugins.
type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// pluginCols lista as colunas de plugins (alias p) mais as do autor (alias u).
const pluginCols = `p.id, p.name, p.description, p.panel_url, p.icon, p.author_id, u.username,
	p.status, p.review_note, p.reviewed_by::text, p.created_at, p.updated_at, p.source, p.version,
	p.live_version, p.review_version, p.permissions, p.link_enabled, u.suspended_at IS NOT NULL`

// liveSQL é o Plugin.Live em SQL (aliases p e u).
const liveSQL = `(p.status = 'approved' OR
	(p.source = 'hosted' AND p.status <> 'removed' AND u.suspended_at IS NULL))`

func pluginDest(p *Plugin) []any {
	return []any{&p.ID, &p.Name, &p.Description, &p.PanelURL, &p.Icon, &p.AuthorID, &p.AuthorUsername,
		&p.Status, &p.ReviewNote, &p.ReviewedBy, &p.CreatedAt, &p.UpdatedAt, &p.Source, &p.Version,
		&p.LiveVersion, &p.ReviewVersion, &p.Permissions, &p.LinkEnabled, &p.AuthorSuspended}
}

func scanPlugin(row pgx.Row) (Plugin, error) {
	var p Plugin
	err := row.Scan(pluginDest(&p)...)
	p.PanelURL = panelURL(p)
	return p, err
}

// panelURL: nos hospedados, o caminho da página servida pela Salinha. A versão
// na URL só faz o iframe recarregar quando ela muda.
func panelURL(p Plugin) string {
	if p.Source != SourceHosted {
		return p.PanelURL
	}
	return fmt.Sprintf("/api/plugin-pages/%s?v=%d", p.ID, p.LiveVersion)
}

func collectPlugins(rows pgx.Rows) ([]Plugin, error) {
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Plugin, error) { return scanPlugin(row) })
}

func scanOne(row pgx.Row) (Plugin, error) {
	p, err := scanPlugin(row)
	if errors.Is(err, pgx.ErrNoRows) {
		return Plugin{}, ErrNotFound
	}
	if err != nil {
		return Plugin{}, fmt.Errorf("plugin: ler: %w", err)
	}
	return p, nil
}

func (r *Repository) Get(ctx context.Context, id string) (Plugin, error) {
	return scanOne(r.db.QueryRow(ctx, `
		SELECT `+pluginCols+` FROM plugins p JOIN users u ON u.id = p.author_id WHERE p.id = $1`, id))
}

// maxListed: teto de qualquer lista de fichas.
const maxListed = 200

// ListFilter escolhe quais fichas a lista traz.
type ListFilter struct {
	// All: também as que não estão aprovadas (só o time, e só pelas rotas antigas).
	All bool
	// Hosted: também as hospedadas. O app antigo não pede e não as recebe.
	Hosted bool
}

// List por nome.
func (r *Repository) List(ctx context.Context, f ListFilter) ([]Plugin, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+pluginCols+` FROM plugins p JOIN users u ON u.id = p.author_id
		WHERE ($1 OR p.status = 'approved') AND ($2 OR p.source = 'url')
		ORDER BY p.name, p.created_at LIMIT $3`, f.All, f.Hosted, maxListed)
	if err != nil {
		return nil, fmt.Errorf("plugin: listar: %w", err)
	}
	return collectPlugins(rows)
}

// ListByAuthor: os plugins de uma pessoa, do mais mexido para o mais antigo.
func (r *Repository) ListByAuthor(ctx context.Context, authorID string) ([]Plugin, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+pluginCols+` FROM plugins p JOIN users u ON u.id = p.author_id
		WHERE p.author_id = $1 ORDER BY p.updated_at DESC, p.id LIMIT $2`, authorID, maxListed)
	if err != nil {
		return nil, fmt.Errorf("plugin: listar do autor: %w", err)
	}
	return collectPlugins(rows)
}
