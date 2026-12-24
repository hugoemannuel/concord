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

// where casa com um dos dois índices parciais (do servidor ou da pessoa). Um
// "IS NOT DISTINCT FROM" serviria para os dois e não usaria nenhum.
func (s Slot) where() string {
	if s.Personal {
		return `plugin_id = $1 AND server_id = $2 AND user_id = $3::uuid`
	}
	return `plugin_id = $1 AND server_id = $2 AND user_id IS NULL AND $3::uuid IS NULL`
}

// args: plugin, servidor, dona (nulo quando o valor é do servidor) e chave.
func (s Slot) args() []any {
	var owner *string
	if s.Personal {
		owner = &s.UserID
	}
	return []any{s.PluginID, s.ServerID, owner, s.Key}
}

// ReadEntry devolve null e versão 0 quando a chave não existe.
func (r *Repository) ReadEntry(ctx context.Context, s Slot) (Entry, error) {
	var value string
	var e Entry
	err := r.db.QueryRow(ctx, `SELECT value, version FROM plugin_storage WHERE `+s.where()+` AND key = $4`, s.args()...).Scan(&value, &e.Version)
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
	scopeBytes, scopeKeys, ownerBytes int
	version                           int64
}

// WriteEntry grava com o plugin travado naquele servidor (a conta dos limites vale
// para a gravação que a leu) e devolve a versão nova.
func (r *Repository) WriteEntry(ctx context.Context, s Slot, w Write) (int64, error) {
	var version int64
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended('plugin_storage:' || $1 || $2, 0))`, s.PluginID, s.ServerID); err != nil {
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
	if u.scopeBytes+size > limit || u.scopeKeys >= MaxKeys || u.ownerBytes+size > MaxOwnerBytes {
		return ErrStorageFull
	}
	return nil
}

func readUsage(ctx context.Context, tx pgx.Tx, s Slot) (usage, error) {
	var u usage
	err := tx.QueryRow(ctx, `
		SELECT COALESCE(SUM(size) FILTER (WHERE key <> $4), 0), COUNT(*) FILTER (WHERE key <> $4),
			COALESCE(MAX(version) FILTER (WHERE key = $4), 0)
		FROM plugin_storage WHERE `+s.where(), s.args()...).Scan(&u.scopeBytes, &u.scopeKeys, &u.version)
	if err != nil {
		return usage{}, fmt.Errorf("plugin: somar armazenamento: %w", err)
	}
	// Quem enche o disco abrindo servidores só esgota a própria cota.
	err = tx.QueryRow(ctx, `
		SELECT COALESCE(SUM(st.size), 0) FROM servers s
		JOIN servers mine ON mine.owner_id = s.owner_id
		JOIN plugin_storage st ON st.server_id = mine.id
		WHERE s.id = $1`, s.ServerID).Scan(&u.ownerBytes)
	if err != nil {
		return usage{}, fmt.Errorf("plugin: somar armazenamento do dono: %w", err)
	}
	return u, nil
}

// putEntry: a primeira versão de uma chave é a hora em milissegundos. Apagar e
// gravar de novo nunca repete um número, e quem leu o valor antigo leva o conflito.
func putEntry(ctx context.Context, tx pgx.Tx, s Slot, value []byte, version int64) (int64, error) {
	sql := `UPDATE plugin_storage SET value = $5, size = $6, version = version + 1, updated_at = NOW()
		WHERE ` + s.where() + ` AND key = $4 RETURNING version`
	if version == 0 {
		sql = `INSERT INTO plugin_storage (plugin_id, server_id, user_id, key, value, size, version)
			VALUES ($1, $2, $3, $4, $5, $6, (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint) RETURNING version`
	}
	err := tx.QueryRow(ctx, sql, append(s.args(), string(value), entrySize(s.Key, value))...).Scan(&version)
	if err != nil {
		return 0, fmt.Errorf("plugin: gravar armazenamento: %w", err)
	}
	return version, nil
}

func (r *Repository) DeleteEntry(ctx context.Context, s Slot) error {
	return r.exec(ctx, "apagar do armazenamento", `DELETE FROM plugin_storage WHERE `+s.where()+` AND key = $4`, s.args()...)
}
