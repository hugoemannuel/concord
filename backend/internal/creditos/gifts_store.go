package creditos

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// giftKinds: os lançamentos que são presente recebido (o presente comprado
// e a transferência recebida), em SQL.
const giftKinds = `('presente', 'transferencia_recebida')`

// UnseenGifts: os presentes recebidos pela pessoa sem linha em
// creditos_presentes_vistos, do mais novo para o mais velho.
func (r *Repository) UnseenGifts(ctx context.Context, userID string, limit int) ([]Entry, error) {
	rows, err := r.db.Query(ctx, `SELECT `+entryCols+entryFrom+`
		WHERE l.user_id = $1 AND l.tipo IN `+giftKinds+` AND l.valor_centavos > 0
			AND NOT EXISTS (SELECT 1 FROM creditos_presentes_vistos v WHERE v.lancamento_id = l.id)
		ORDER BY l.id DESC LIMIT $2`, userID, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Entry, error) {
		e, err := scanEntry(row)
		e.UserID = userID
		return e, err
	})
}

// MarkGiftsSeen grava os presentes como vistos, só os que são presentes
// recebidos da própria pessoa. O razão não muda (é só inserção); repetir
// não faz nada.
func (r *Repository) MarkGiftsSeen(ctx context.Context, userID string, ids []int64) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO creditos_presentes_vistos (lancamento_id, user_id)
		SELECT l.id, l.user_id FROM creditos_lancamentos l
		WHERE l.user_id = $1 AND l.id = ANY($2) AND l.tipo IN `+giftKinds+`
		ON CONFLICT (lancamento_id) DO NOTHING`, userID, ids)
	if err != nil {
		return fmt.Errorf("marcar presentes vistos: %w", err)
	}
	return nil
}

// EntryByID: um lançamento da pessoa, com a contraparte como o extrato a
// mostra (ErrNotFound se não existe ou é de outra pessoa).
func (r *Repository) EntryByID(ctx context.Context, userID string, id int64) (Entry, error) {
	e, err := scanEntry(r.db.QueryRow(ctx, `SELECT `+entryCols+entryFrom+` WHERE l.id = $1 AND l.user_id = $2`, id, userID))
	if errors.Is(err, pgx.ErrNoRows) {
		return Entry{}, ErrNotFound
	}
	if err != nil {
		return Entry{}, err
	}
	e.UserID = userID
	return e, nil
}
