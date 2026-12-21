package typingstyle

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// Find devolve o estilo salvo; quem nunca escolheu volta com tudo vazio.
func (r *Repository) Find(ctx context.Context, userID string) (Style, error) {
	var s Style
	err := r.db.QueryRow(ctx, `SELECT animation, phrase_id, custom_text FROM typing_styles WHERE user_id = $1`, userID).
		Scan(&s.Animation, &s.PhraseID, &s.Text)
	if errors.Is(err, pgx.ErrNoRows) {
		return Style{}, nil
	}
	if err != nil {
		return Style{}, fmt.Errorf("ler o estilo do digitando: %w", err)
	}
	return s, nil
}

// Load devolve o estilo e quem bloqueou a pessoa, numa consulta só. Quem nunca
// escolheu nada nem chega a ler os bloqueios.
func (r *Repository) Load(ctx context.Context, userID string) (Stored, error) {
	var st Stored
	err := r.db.QueryRow(ctx, `
		SELECT s.animation, s.phrase_id, s.custom_text,
			ARRAY(SELECT b.blocker_id::text FROM user_blocks b WHERE b.blocked_id = s.user_id LIMIT $2)
		FROM typing_styles s WHERE s.user_id = $1`, userID, maxBlockers+1).
		Scan(&st.Animation, &st.PhraseID, &st.Text, &st.BlockedBy)
	if errors.Is(err, pgx.ErrNoRows) {
		return Stored{}, nil
	}
	if err != nil {
		return Stored{}, fmt.Errorf("carregar o estilo do digitando: %w", err)
	}
	return st, nil
}

func (r *Repository) Save(ctx context.Context, userID string, s Style) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO typing_styles (user_id, animation, phrase_id, custom_text) VALUES ($1, $2, $3, $4)
		ON CONFLICT (user_id) DO UPDATE
		SET animation = EXCLUDED.animation, phrase_id = EXCLUDED.phrase_id,
			custom_text = EXCLUDED.custom_text, updated_at = now()`,
		userID, s.Animation, s.PhraseID, s.Text)
	if err != nil {
		return fmt.Errorf("gravar o estilo do digitando: %w", err)
	}
	return nil
}

// ClearPhrase volta a frase à padrão e mantém a animação; false se já era a padrão.
func (r *Repository) ClearPhrase(ctx context.Context, userID string) (bool, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE typing_styles SET phrase_id = '', custom_text = '', updated_at = now()
		WHERE user_id = $1 AND (phrase_id <> '' OR custom_text <> '')`, userID)
	if err != nil {
		return false, fmt.Errorf("limpar a frase do digitando: %w", err)
	}
	return tag.RowsAffected() > 0, nil
}
