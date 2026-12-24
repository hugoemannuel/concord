package externalimage

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

func (r *Repository) Reuse(ctx context.Context, sourceHash []byte, since time.Time) (string, error) {
	var id string
	err := r.db.QueryRow(ctx, `
		UPDATE external_images SET used_at = NOW()
		WHERE id = (SELECT id FROM external_images WHERE source_hash = $1 AND fetched_at > $2 ORDER BY fetched_at DESC LIMIT 1)
		RETURNING id::text`, sourceHash, since).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	return id, err
}

func (r *Repository) Add(ctx context.Context, id, owner string, sourceHash []byte, size int64) error {
	_, err := r.db.Exec(ctx, `INSERT INTO external_images (id, owner_id, source_hash, size_bytes) VALUES ($1, $2, $3, $4)`, id, owner, sourceHash, size)
	return err
}

func (r *Repository) OwnerBytes(ctx context.Context, owner string) (int64, error) {
	var total int64
	err := r.db.QueryRow(ctx, `SELECT COALESCE(SUM(size_bytes), 0)::bigint FROM external_images WHERE owner_id = $1`, owner).Scan(&total)
	return total, err
}

func (r *Repository) TotalBytes(ctx context.Context) (int64, error) {
	var total int64
	err := r.db.QueryRow(ctx, `SELECT COALESCE(SUM(size_bytes), 0)::bigint FROM external_images`).Scan(&total)
	return total, err
}

func (r *Repository) DropUnused(ctx context.Context, before time.Time, limit int) ([]string, error) {
	return r.ids(ctx, `
		DELETE FROM external_images WHERE used_at < $1 AND id IN (
			SELECT e.id FROM external_images e
			WHERE e.used_at < $1 AND NOT EXISTS (SELECT 1 FROM message_external_images m WHERE m.image_id = e.id)
			LIMIT $2)
		RETURNING id::text`, before, limit)
}

// DropOverQuota tira, de cada dono acima de quota bytes, as que estão há mais tempo
// sem uso. As mensagens antigas dele ficam sem a imagem.
func (r *Repository) DropOverQuota(ctx context.Context, before time.Time, quota int64) ([]string, error) {
	return r.ids(ctx, `
		DELETE FROM external_images WHERE used_at < $1 AND id IN (
			SELECT id FROM (
				SELECT id, SUM(size_bytes) OVER (PARTITION BY owner_id ORDER BY used_at DESC, id) AS kept
				FROM external_images
			) t WHERE kept > $2)
		RETURNING id::text`, before, quota)
}

// DropOldest tira as que estão há mais tempo sem uso até somar excess bytes,
// começando pelo dono que mais ocupa.
func (r *Repository) DropOldest(ctx context.Context, before time.Time, excess int64) ([]string, error) {
	return r.ids(ctx, `
		DELETE FROM external_images WHERE used_at < $1 AND id IN (
			SELECT id FROM (
				SELECT id, SUM(size_bytes) OVER (ORDER BY owner_bytes DESC, owner_id, used_at, id) - size_bytes AS freed
				FROM (
					SELECT id, owner_id, used_at, size_bytes, SUM(size_bytes) OVER (PARTITION BY owner_id) AS owner_bytes
					FROM external_images
				) o WHERE used_at < $1
			) t WHERE freed < $2)
		RETURNING id::text`, before, excess)
}

func (r *Repository) Known(ctx context.Context, ids []string) (map[string]bool, error) {
	found, err := r.ids(ctx, `SELECT id::text FROM external_images WHERE id = ANY($1::uuid[])`, ids)
	known := make(map[string]bool, len(found))
	for _, id := range found {
		known[id] = true
	}
	return known, err
}

func (r *Repository) ids(ctx context.Context, sql string, args ...any) ([]string, error) {
	rows, err := r.db.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
