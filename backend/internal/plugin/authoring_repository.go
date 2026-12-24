package plugin

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

// KeptVersions: quantas versões ficam guardadas, fora a que está no ar e a que
// espera o time.
const KeptVersions = 10

// Version é uma edição publicada pelo autor.
type Version struct {
	Version     int       `json:"version"`
	Name        string    `json:"name"`
	Description string    `json:"description"`
	Icon        string    `json:"icon"`
	Permissions []string  `json:"permissions"`
	Size        int       `json:"size"`
	CreatedAt   time.Time `json:"created_at"`
	// HTML só vem ao abrir uma versão, não na lista.
	HTML string `json:"html,omitempty"`
}

// Create grava a ficha: a de URL já entra na fila do time (como sempre foi); a
// hospedada nasce rascunho, com a versão 1. Passou de limit, ErrPluginLimit.
func (r *Repository) Create(ctx context.Context, authorID string, d Draft, limit int) (Plugin, error) {
	var id string
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if err := checkLimit(ctx, tx, authorID, limit); err != nil {
			return err
		}
		status, version := StatusPending, 0
		if d.Source == SourceHosted {
			status, version = StatusDraft, 1
		}
		if err := tx.QueryRow(ctx, `
			INSERT INTO plugins (name, description, panel_url, icon, author_id, source, status, permissions, version, live_version)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9) RETURNING id::text`,
			d.Name, d.Description, d.PanelURL, d.Icon, authorID, d.Source, status, d.Permissions, version).Scan(&id); err != nil {
			return fmt.Errorf("plugin: criar: %w", err)
		}
		if d.Source != SourceHosted {
			return nil
		}
		return insertVersion(ctx, tx, id, version, d)
	})
	if err != nil {
		return Plugin{}, err
	}
	return r.Get(ctx, id)
}

// checkLimit conta os plugins da pessoa com a linha dela travada, para dois
// pedidos juntos não passarem do limite.
func checkLimit(ctx context.Context, tx pgx.Tx, authorID string, limit int) error {
	var n int
	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended('plugins:' || $1, 0))`, authorID); err != nil {
		return fmt.Errorf("plugin: travar autor: %w", err)
	}
	if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM plugins WHERE author_id = $1`, authorID).Scan(&n); err != nil {
		return fmt.Errorf("plugin: contar do autor: %w", err)
	}
	if n >= limit {
		return ErrPluginLimit
	}
	return nil
}

func insertVersion(ctx context.Context, tx pgx.Tx, id string, version int, d Draft) error {
	_, err := tx.Exec(ctx, `
		INSERT INTO plugin_versions (plugin_id, version, name, description, icon, permissions, html)
		VALUES ($1, $2, $3, $4, $5, $6, $7)`, id, version, d.Name, d.Description, d.Icon, d.Permissions, d.HTML)
	if err != nil {
		return fmt.Errorf("plugin: gravar versão: %w", err)
	}
	return nil
}

// Publish grava a próxima versão. Num plugin fora da vitrine ela já vale; num
// aprovado, quem usa continua na versão que o time viu.
func (r *Repository) Publish(ctx context.Context, id string, d Draft) (Plugin, error) {
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		var version int
		var status Status
		err := tx.QueryRow(ctx, `
			UPDATE plugins SET version = version + 1, updated_at = NOW()
			WHERE id = $1 AND source = 'hosted' AND status <> 'removed' RETURNING version, status`, id).Scan(&version, &status)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrRemoved
		}
		if err != nil {
			return fmt.Errorf("plugin: nova versão: %w", err)
		}
		if err := insertVersion(ctx, tx, id, version, d); err != nil {
			return err
		}
		if status != StatusApproved {
			if err := goLive(ctx, tx, id, version); err != nil {
				return err
			}
		}
		return pruneVersions(ctx, tx, id)
	})
	if err != nil {
		return Plugin{}, err
	}
	return r.Get(ctx, id)
}

// goLive põe a versão no ar: a ficha passa a ser a dela.
func goLive(ctx context.Context, tx pgx.Tx, id string, version int) error {
	_, err := tx.Exec(ctx, `
		UPDATE plugins p SET name = v.name, description = v.description, icon = v.icon,
			permissions = v.permissions, live_version = v.version
		FROM plugin_versions v WHERE p.id = $1 AND v.plugin_id = p.id AND v.version = $2`, id, version)
	if err != nil {
		return fmt.Errorf("plugin: pôr versão no ar: %w", err)
	}
	return nil
}

func pruneVersions(ctx context.Context, tx pgx.Tx, id string) error {
	_, err := tx.Exec(ctx, `
		DELETE FROM plugin_versions v USING plugins p
		WHERE p.id = $1 AND v.plugin_id = p.id AND v.version <= p.version - $2
			AND v.version <> p.live_version AND v.version IS DISTINCT FROM p.review_version`, id, KeptVersions)
	if err != nil {
		return fmt.Errorf("plugin: limpar versões: %w", err)
	}
	return nil
}

const versionCols = `version, name, description, icon, permissions, octet_length(html), created_at`

func versionDest(v *Version) []any {
	return []any{&v.Version, &v.Name, &v.Description, &v.Icon, &v.Permissions, &v.Size, &v.CreatedAt}
}

// Versions: da mais nova para a mais antiga, sem o HTML.
func (r *Repository) Versions(ctx context.Context, id string) ([]Version, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+versionCols+` FROM plugin_versions WHERE plugin_id = $1 ORDER BY version DESC LIMIT $2`, id, maxListed)
	if err != nil {
		return nil, fmt.Errorf("plugin: versões: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Version, error) {
		var v Version
		err := row.Scan(versionDest(&v)...)
		return v, err
	})
}

// VersionHTML abre uma versão, com o HTML.
func (r *Repository) VersionHTML(ctx context.Context, id string, version int) (Version, error) {
	var v Version
	err := r.db.QueryRow(ctx, `
		SELECT `+versionCols+`, html FROM plugin_versions WHERE plugin_id = $1 AND version = $2`, id, version).
		Scan(append(versionDest(&v), &v.HTML)...)
	if errors.Is(err, pgx.ErrNoRows) {
		return Version{}, ErrNotFound
	}
	if err != nil {
		return Version{}, fmt.Errorf("plugin: abrir versão: %w", err)
	}
	return v, nil
}

// SetLink liga ou desliga "quem tem o link pode instalar".
func (r *Repository) SetLink(ctx context.Context, id string, on bool) error {
	return r.exec(ctx, "link", `UPDATE plugins SET link_enabled = $2 WHERE id = $1`, id, on)
}

// RequestListing põe a última versão na fila do time.
func (r *Repository) RequestListing(ctx context.Context, id string) error {
	return r.exec(ctx, "pedir vitrine", `
		UPDATE plugins SET review_version = version, review_note = NULL, updated_at = NOW(),
			status = CASE WHEN status = 'approved' THEN status ELSE 'pending' END
		WHERE id = $1 AND status <> 'removed'`, id)
}

// CancelListing tira o pedido da fila; o que já está na vitrine continua.
func (r *Repository) CancelListing(ctx context.Context, id string) error {
	return r.exec(ctx, "cancelar pedido", `
		UPDATE plugins SET review_version = NULL, updated_at = NOW(),
			status = CASE WHEN status = 'pending' THEN 'draft' ELSE status END
		WHERE id = $1`, id)
}

// Delete apaga o plugin de vez, de todos os servidores.
func (r *Repository) Delete(ctx context.Context, id string) error {
	return r.exec(ctx, "apagar", `DELETE FROM plugins WHERE id = $1`, id)
}

func (r *Repository) exec(ctx context.Context, what, sql string, args ...any) error {
	if _, err := r.db.Exec(ctx, sql, args...); err != nil {
		return fmt.Errorf("plugin: %s: %w", what, err)
	}
	return nil
}

// LivePage: a página da versão no ar; ErrNotFound se o plugin saiu do ar.
func (r *Repository) LivePage(ctx context.Context, pluginID string) (Page, error) {
	var p Page
	err := r.db.QueryRow(ctx, `
		SELECT v.html, v.permissions FROM plugins p
		JOIN users u ON u.id = p.author_id
		JOIN plugin_versions v ON v.plugin_id = p.id AND v.version = p.live_version
		WHERE p.id = $1 AND `+liveSQL, pluginID).Scan(&p.HTML, &p.Permissions)
	if errors.Is(err, pgx.ErrNoRows) {
		return Page{}, ErrNotFound
	}
	if err != nil {
		return Page{}, fmt.Errorf("plugin: abrir página: %w", err)
	}
	return p, nil
}
