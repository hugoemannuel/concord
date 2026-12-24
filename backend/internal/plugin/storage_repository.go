package plugin

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// StorageAllowed: o membro ligou o plugin e aceitou o armazenamento. O autor
// pode sempre, para testar antes de instalar.
func (r *Repository) StorageAllowed(ctx context.Context, serverID, userID, pluginID string) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM plugins p
			JOIN users u ON u.id = p.author_id
			LEFT JOIN member_plugins m ON m.plugin_id = p.id AND m.server_id = $1 AND m.user_id = $2
			WHERE p.id = $3 AND `+liveSQL+` AND (
				(p.author_id = $2 AND p.source = 'hosted')
				OR ('armazenamento' = ANY(p.permissions) AND 'armazenamento' = ANY(m.permissions))))`,
		serverID, userID, pluginID).Scan(&ok)
	if err != nil {
		return false, fmt.Errorf("plugin: conferir armazenamento: %w", err)
	}
	return ok, nil
}

// owner é o user_id da linha: nulo quando o valor é do servidor.
func (s Slot) owner() *string {
	if s.Personal {
		return &s.UserID
	}
	return nil
}

func (s Slot) args() []any { return []any{s.PluginID, s.ServerID, s.owner(), s.Key} }

const slotSQL = `plugin_id = $1 AND server_id = $2 AND user_id IS NOT DISTINCT FROM $3::uuid AND key = $4`

// ReadEntry devolve null e versão 0 quando a chave não existe.
func (r *Repository) ReadEntry(ctx context.Context, s Slot) (Entry, error) {
	var value string
	var e Entry
	err := r.db.QueryRow(ctx, `SELECT value, version FROM plugin_storage WHERE `+slotSQL, s.args()...).Scan(&value, &e.Version)
	if errors.Is(err, pgx.ErrNoRows) {
		return Entry{Value: []byte("null")}, nil
	}
	if err != nil {
		return Entry{}, fmt.Errorf("plugin: ler armazenamento: %w", err)
	}
	e.Value = []byte(value)
	return e, nil
}

// usage é quanto já está guardado, sem contar a chave que vai mudar.
type usage struct {
	scopeBytes, scopeKeys, pluginBytes int
	version                            int64
}

// WriteEntry grava com o plugin travado (as contas dos limites valem para a
// gravação que as leu) e devolve a versão nova.
func (r *Repository) WriteEntry(ctx context.Context, s Slot, w Write) (int64, error) {
	var version int64
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended('plugin_storage:' || $1, 0))`, s.PluginID); err != nil {
			return fmt.Errorf("plugin: travar armazenamento: %w", err)
		}
		u, err := readUsage(ctx, tx, s)
		if err != nil {
			return err
		}
		if err := checkWrite(u, s, w); err != nil {
			return err
		}
		version, err = putEntry(ctx, tx, s, w.Value, u.version)
		return err
	})
	return version, err
}

// entrySize conta também a chave e o custo da linha: sem isso, milhares de
// valores de um byte caberiam no limite.
func entrySize(key string, value []byte) int { return len(value) + len(key) + 256 }

// checkWrite: a versão esperada e os limites, com a contagem já feita.
func checkWrite(u usage, s Slot, w Write) error {
	if w.IfVersion != nil && *w.IfVersion != u.version {
		return ErrStorageConflict
	}
	limit := MaxServerBytes
	if s.Personal {
		limit = MaxMemberBytes
	}
	size := entrySize(s.Key, w.Value)
	if u.scopeBytes+size > limit || u.scopeKeys >= MaxKeys || u.pluginBytes+size > MaxPluginBytes {
		return ErrStorageFull
	}
	return nil
}

func readUsage(ctx context.Context, tx pgx.Tx, s Slot) (usage, error) {
	var u usage
	err := tx.QueryRow(ctx, `
		SELECT COALESCE(SUM(size) FILTER (WHERE same_scope AND NOT same_key), 0),
			COUNT(*) FILTER (WHERE same_scope AND NOT same_key),
			COALESCE(SUM(size) FILTER (WHERE NOT (same_scope AND same_key)), 0),
			COALESCE(MAX(version) FILTER (WHERE same_scope AND same_key), 0)
		FROM (
			SELECT size, version, key = $4 AS same_key,
				server_id = $2 AND user_id IS NOT DISTINCT FROM $3::uuid AS same_scope
			FROM plugin_storage WHERE plugin_id = $1
		) t`, s.args()...).Scan(&u.scopeBytes, &u.scopeKeys, &u.pluginBytes, &u.version)
	if err != nil {
		return usage{}, fmt.Errorf("plugin: somar armazenamento: %w", err)
	}
	return u, nil
}

func putEntry(ctx context.Context, tx pgx.Tx, s Slot, value []byte, version int64) (int64, error) {
	sql := `UPDATE plugin_storage SET value = $5, size = $6, version = version + 1, updated_at = NOW()
		WHERE ` + slotSQL + ` RETURNING version`
	if version == 0 {
		sql = `INSERT INTO plugin_storage (plugin_id, server_id, user_id, key, value, size)
			VALUES ($1, $2, $3, $4, $5, $6) RETURNING version`
	}
	err := tx.QueryRow(ctx, sql, append(s.args(), string(value), entrySize(s.Key, value))...).Scan(&version)
	if err != nil {
		return 0, fmt.Errorf("plugin: gravar armazenamento: %w", err)
	}
	return version, nil
}

func (r *Repository) DeleteEntry(ctx context.Context, s Slot) error {
	return r.exec(ctx, "apagar do armazenamento", `DELETE FROM plugin_storage WHERE `+slotSQL, s.args()...)
}
