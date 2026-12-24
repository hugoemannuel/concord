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

// pluginCols lista as colunas de plugins (alias p) mais o nome do autor (alias u).
const pluginCols = `p.id, p.name, p.description, p.panel_url, p.icon, p.author_id, u.username,
	p.status, p.review_note, p.reviewed_by::text, p.created_at, p.updated_at`

func scanPlugin(row pgx.Row) (Plugin, error) {
	var p Plugin
	err := row.Scan(&p.ID, &p.Name, &p.Description, &p.PanelURL, &p.Icon, &p.AuthorID, &p.AuthorUsername,
		&p.Status, &p.ReviewNote, &p.ReviewedBy, &p.CreatedAt, &p.UpdatedAt)
	return p, err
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

// Create grava a ficha como pendente.
func (r *Repository) Create(ctx context.Context, authorID string, d Draft) (Plugin, error) {
	return scanOne(r.db.QueryRow(ctx, `
		WITH p AS (
			INSERT INTO plugins (name, description, panel_url, icon, author_id)
			VALUES ($1, $2, $3, COALESCE(NULLIF($4, ''), 'quebra-cabeca'), $5) RETURNING *
		)
		SELECT `+pluginCols+` FROM p JOIN users u ON u.id = p.author_id`,
		d.Name, d.Description, d.PanelURL, d.Icon, authorID))
}

func (r *Repository) Get(ctx context.Context, id string) (Plugin, error) {
	return scanOne(r.db.QueryRow(ctx, `
		SELECT `+pluginCols+` FROM plugins p JOIN users u ON u.id = p.author_id WHERE p.id = $1`, id))
}

// List: só as aprovadas, a menos que includeAll. Ordem por nome.
func (r *Repository) List(ctx context.Context, includeAll bool) ([]Plugin, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+pluginCols+` FROM plugins p JOIN users u ON u.id = p.author_id
		WHERE $1 OR p.status = 'approved'
		ORDER BY p.name, p.created_at`, includeAll)
	if err != nil {
		return nil, fmt.Errorf("plugin: listar: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Plugin, error) { return scanPlugin(row) })
}

// SetReview registra a decisão do time (a validação da transição é do service).
func (r *Repository) SetReview(ctx context.Context, id string, status Status, note *string, reviewerID string) (Plugin, error) {
	return scanOne(r.db.QueryRow(ctx, `
		WITH p AS (
			UPDATE plugins SET status = $2, review_note = $3, reviewed_by = $4, updated_at = NOW()
			WHERE id = $1 RETURNING *
		)
		SELECT `+pluginCols+` FROM p JOIN users u ON u.id = p.author_id`,
		id, string(status), note, reviewerID))
}

// ServersWith devolve os servidores que instalaram o plugin.
func (r *Repository) ServersWith(ctx context.Context, pluginID string) ([]string, error) {
	rows, err := r.db.Query(ctx, `SELECT server_id::text FROM server_plugins WHERE plugin_id = $1`, pluginID)
	if err != nil {
		return nil, fmt.Errorf("plugin: servidores: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
