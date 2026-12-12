package aviso

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

const columns = `id, titulo, texto, COALESCE(imagem_id::text, ''), botao_texto, botao_destino, criado_em, expira_em, encerrado_em`

func (r *Repository) list(ctx context.Context, tail string, args ...any) ([]Announcement, error) {
	rows, err := r.db.Query(ctx, `SELECT `+columns+` FROM avisos `+tail, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Announcement, error) {
		var a Announcement
		var imageID string
		err := row.Scan(&a.ID, &a.Title, &a.Text, &imageID, &a.ButtonLabel, &a.ButtonTarget, &a.CreatedAt, &a.ExpiresAt, &a.EndedAt)
		a.ImageURL = imageURL(imageID)
		return a, err
	})
}

// Active: no ar em now, do mais antigo ao mais novo.
func (r *Repository) Active(ctx context.Context, now time.Time) ([]Announcement, error) {
	return r.list(ctx, `WHERE encerrado_em IS NULL AND expira_em > $1 ORDER BY criado_em, id`, now)
}

// Recent: os últimos enviados, do mais novo ao mais antigo.
func (r *Repository) Recent(ctx context.Context, limit int) ([]Announcement, error) {
	return r.list(ctx, `ORDER BY criado_em DESC, id LIMIT $1`, limit)
}

func (r *Repository) Insert(ctx context.Context, a Announcement, imageID, authorID string) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO avisos (id, titulo, texto, imagem_id, botao_texto, botao_destino, criado_por, criado_em, expira_em)
		VALUES ($1, $2, $3, NULLIF($4, '')::uuid, $5, $6, $7, $8, $9)`,
		a.ID, a.Title, a.Text, imageID, a.ButtonLabel, a.ButtonTarget, authorID, a.CreatedAt, a.ExpiresAt)
	return err
}

// End encerra um aviso que ainda está no ar; os outros são ErrNotFound.
func (r *Repository) End(ctx context.Context, id string, now time.Time) error {
	tag, err := r.db.Exec(ctx,
		`UPDATE avisos SET encerrado_em = $2 WHERE id = $1 AND encerrado_em IS NULL AND expira_em > $2`, id, now)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return err
}
