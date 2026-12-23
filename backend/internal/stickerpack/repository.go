package stickerpack

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// seedSQL: published_at preenchido, porque a figurinha do app é de todos.
const seedSQL = `
	INSERT INTO server_stickers (id, pack, name, file_id, content_type, size_bytes, created_at, published_at)
	VALUES ($1, $2, $3, $1, $4, $5, $6, $6)
	ON CONFLICT (id) DO UPDATE SET
		name = EXCLUDED.name, content_type = EXCLUDED.content_type, size_bytes = EXCLUDED.size_bytes`

// Seed grava as figurinhas dos pacotes, dentro ou fora da temporada (é a linha
// que segura a mensagem antiga). Roda em todo boot: a que já existe só recebe
// o nome e o tamanho desta versão.
func (r *Repository) Seed(ctx context.Context, packs *Packs) error {
	batch := &pgx.Batch{}
	for _, pack := range packs.packs {
		for _, s := range pack.Stickers {
			batch.Queue(seedSQL, s.ID, pack.ID, s.Name, s.ContentType, s.SizeBytes, s.CreatedAt)
		}
	}
	if err := r.db.SendBatch(ctx, batch).Close(); err != nil {
		return fmt.Errorf("gravar pacotes de figurinhas: %w", err)
	}
	return nil
}
