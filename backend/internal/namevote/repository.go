package namevote

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	pgUniqueViolation     = "23505"
	pgForeignKeyViolation = "23503"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// Tally conta os votos de cada nome, do mais novo para o mais antigo.
func (r *Repository) Tally(ctx context.Context) (Tally, error) {
	rows, err := r.db.Query(ctx, `
		SELECT s.id, s.name, s.author_id, COALESCE(u.username, ''), s.created_at,
			(SELECT COUNT(*) FROM name_vote_votes v WHERE v.suggestion_id = s.id)::int
		FROM name_vote_suggestions s
		LEFT JOIN users u ON u.id = s.author_id
		ORDER BY s.created_at DESC, s.id DESC`)
	if err != nil {
		return Tally{}, err
	}
	options, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Option, error) {
		var o Option
		err := row.Scan(&o.ID, &o.Name, &o.AuthorID, &o.AuthorUsername, &o.CreatedAt, &o.Votes)
		return o, err
	})
	if err != nil {
		return Tally{}, err
	}
	t := Tally{Options: options}
	for _, o := range options {
		t.Total += o.Votes
	}
	return t, nil
}

// Mine: o voto (nil se não votou) e quantos nomes a pessoa sugeriu.
func (r *Repository) Mine(ctx context.Context, userID string) (*string, int, error) {
	var vote *string
	var n int
	err := r.db.QueryRow(ctx, `
		SELECT (SELECT suggestion_id::text FROM name_vote_votes WHERE user_id = $1),
			(SELECT COUNT(*) FROM name_vote_suggestions WHERE author_id = $1)::int`, userID).Scan(&vote, &n)
	return vote, n, err
}

func (r *Repository) FindByKey(ctx context.Context, key string) (string, bool, error) {
	var id string
	err := r.db.QueryRow(ctx, `SELECT id FROM name_vote_suggestions WHERE name_key = $1`, key).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", false, nil
	}
	return id, err == nil, err
}

// Insert grava a sugestão; nome com a mesma chave devolve ErrNameTaken.
func (r *Repository) Insert(ctx context.Context, name, key, authorID string) (string, error) {
	var id string
	err := r.db.QueryRow(ctx,
		`INSERT INTO name_vote_suggestions (name, name_key, author_id) VALUES ($1, $2, $3) RETURNING id`,
		name, key, authorID).Scan(&id)
	if pgCode(err) == pgUniqueViolation {
		return "", ErrNameTaken
	}
	return id, err
}

func (r *Repository) CountByAuthor(ctx context.Context, userID string) (int, error) {
	var n int
	err := r.db.QueryRow(ctx, `SELECT COUNT(*)::int FROM name_vote_suggestions WHERE author_id = $1`, userID).Scan(&n)
	return n, err
}

// SetVote grava ou troca o voto; sugestão que não existe dá ErrNotFound.
func (r *Repository) SetVote(ctx context.Context, userID, suggestionID string) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO name_vote_votes (user_id, suggestion_id) VALUES ($1, $2)
		ON CONFLICT (user_id) DO UPDATE SET suggestion_id = EXCLUDED.suggestion_id, voted_at = NOW()`,
		userID, suggestionID)
	if pgCode(err) == pgForeignKeyViolation {
		return ErrNotFound
	}
	return err
}

func (r *Repository) DeleteVote(ctx context.Context, userID string) error {
	_, err := r.db.Exec(ctx, `DELETE FROM name_vote_votes WHERE user_id = $1`, userID)
	return err
}

// Delete apaga a sugestão (e, em cascata, os votos nela).
func (r *Repository) Delete(ctx context.Context, id string) error {
	tag, err := r.db.Exec(ctx, `DELETE FROM name_vote_suggestions WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

// MarkNotified marca o resultado da votação que termina em endsAt como
// avisado; false se já estava (o aviso sai uma vez, mesmo com reinício).
func (r *Repository) MarkNotified(ctx context.Context, endsAt time.Time) (bool, error) {
	tag, err := r.db.Exec(ctx, `INSERT INTO name_vote_results (ends_at) VALUES ($1) ON CONFLICT DO NOTHING`, endsAt)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() == 1, nil
}

// MarkInvited marca o convite da pessoa como mandado; false se já estava.
func (r *Repository) MarkInvited(ctx context.Context, userID string) (bool, error) {
	tag, err := r.db.Exec(ctx, `INSERT INTO name_vote_invites (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, userID)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() == 1, nil
}

func pgCode(err error) string {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		return pgErr.Code
	}
	return ""
}
