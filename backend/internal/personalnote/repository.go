package personalnote

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// friendsNow: o apelido só vale com a amizade aceita (n = personal_notes).
const friendsNow = `EXISTS (
	SELECT 1 FROM friendships f
	WHERE f.status = 'accepted'
	  AND ((f.requester_id = n.owner_id AND f.addressee_id = n.target_id)
	    OR (f.requester_id = n.target_id AND f.addressee_id = n.owner_id)))`

func (r *Repository) Nicknames(ctx context.Context, ownerID string) ([]Nickname, error) {
	rows, err := r.db.Query(ctx,
		`SELECT n.target_id::text, n.nickname FROM personal_notes n
		 WHERE n.owner_id = $1 AND n.nickname IS NOT NULL AND `+friendsNow+`
		 ORDER BY n.target_id LIMIT $2`, ownerID, MaxPerOwner)
	if err != nil {
		return nil, fmt.Errorf("listar apelidos de amigos: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Nickname])
}

// NicknamesFor: o apelido que cada um destes donos deu à pessoa (dono ->
// apelido), para o push dizer o nome que quem recebe escolheu.
func (r *Repository) NicknamesFor(ctx context.Context, targetID string, ownerIDs []string) (map[string]string, error) {
	rows, err := r.db.Query(ctx,
		`SELECT n.owner_id::text, n.nickname FROM personal_notes n
		 WHERE n.target_id = $1 AND n.owner_id = ANY($2) AND n.nickname IS NOT NULL AND `+friendsNow,
		targetID, ownerIDs)
	if err != nil {
		return nil, fmt.Errorf("apelidos dados por quem recebe: %w", err)
	}
	out := map[string]string{}
	var ownerID, nickname string
	_, err = pgx.ForEachRow(rows, []any{&ownerID, &nickname}, func() error {
		out[ownerID] = nickname
		return nil
	})
	return out, err
}

// Note: a nota do dono sobre a pessoa ("" sem nota, inclusive se ela nem existe).
func (r *Repository) Note(ctx context.Context, ownerID, targetID string) (string, error) {
	var note string
	err := r.db.QueryRow(ctx,
		`SELECT COALESCE(note, '') FROM personal_notes WHERE owner_id = $1 AND target_id = $2`,
		ownerID, targetID).Scan(&note)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", fmt.Errorf("ler nota: %w", err)
	}
	return note, nil
}

func (r *Repository) SetNickname(ctx context.Context, ownerID, targetID, nickname string) error {
	return r.set(ctx, "nickname", ownerID, targetID, nickname)
}

func (r *Repository) SetNote(ctx context.Context, ownerID, targetID, note string) error {
	return r.set(ctx, "note", ownerID, targetID, note)
}

// set grava ou tira uma das duas colunas (column é constante deste arquivo).
func (r *Repository) set(ctx context.Context, column, ownerID, targetID, value string) error {
	if value == "" {
		return r.unset(ctx, column, ownerID, targetID)
	}
	// O teto conta só linha nova; dois pedidos ao mesmo tempo podem passar dele
	// por poucas linhas, o que não faz diferença.
	tag, err := r.db.Exec(ctx,
		`INSERT INTO personal_notes (owner_id, target_id, `+column+`)
		 SELECT $1, $2, $3
		 WHERE EXISTS (SELECT 1 FROM personal_notes WHERE owner_id = $1 AND target_id = $2)
		    OR (SELECT count(*) FROM personal_notes WHERE owner_id = $1) < $4
		 ON CONFLICT (owner_id, target_id) DO UPDATE SET `+column+` = EXCLUDED.`+column+`, updated_at = NOW()`,
		ownerID, targetID, value, MaxPerOwner)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23503" {
		return ErrUserNotFound
	}
	if err != nil {
		return fmt.Errorf("gravar %s: %w", column, err)
	}
	if tag.RowsAffected() == 0 {
		return ErrLimit
	}
	return nil
}

// unset tira a coluna; sem apelido nem nota, a linha sai.
func (r *Repository) unset(ctx context.Context, column, ownerID, targetID string) error {
	if _, err := r.db.Exec(ctx,
		`UPDATE personal_notes SET `+column+` = NULL, updated_at = NOW() WHERE owner_id = $1 AND target_id = $2`,
		ownerID, targetID); err != nil {
		return fmt.Errorf("tirar %s: %w", column, err)
	}
	if _, err := r.db.Exec(ctx,
		`DELETE FROM personal_notes WHERE owner_id = $1 AND target_id = $2 AND nickname IS NULL AND note IS NULL`,
		ownerID, targetID); err != nil {
		return fmt.Errorf("apagar linha vazia: %w", err)
	}
	return nil
}
