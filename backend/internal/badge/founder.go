package badge

import (
	"context"

	"github.com/jackc/pgx/v5/pgxpool"
)

// FounderGrants dá e tira o badge Fundador (categoria "criador"), que também
// abre o /observabilidade (dev_badge_users). Usado pelo painel do time (ADR 0097);
// o SQL de docs/HOSPEDAGEM.md faz o mesmo à mão.
type FounderGrants struct {
	db *pgxpool.Pool
}

func NewFounderGrants(db *pgxpool.Pool) *FounderGrants {
	return &FounderGrants{db: db}
}

// GrantFounder põe a conta em dev_badge_users. false = já tinha.
func (f *FounderGrants) GrantFounder(ctx context.Context, userID string) (bool, error) {
	tag, err := f.db.Exec(ctx, `INSERT INTO dev_badge_users (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, userID)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() == 1, nil
}

// RevokeFounder tira a conta de dev_badge_users e apaga a data de quando o
// badge foi ganho (se voltar, começa do zero). false = não tinha.
func (f *FounderGrants) RevokeFounder(ctx context.Context, userID string) (bool, error) {
	tx, err := f.db.Begin(ctx)
	if err != nil {
		return false, err
	}
	defer tx.Rollback(ctx)
	tag, err := tx.Exec(ctx, `DELETE FROM dev_badge_users WHERE user_id = $1`, userID)
	if err != nil {
		return false, err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM user_badges WHERE user_id = $1 AND category = 'criador'`, userID); err != nil {
		return false, err
	}
	return tag.RowsAffected() == 1, tx.Commit(ctx)
}
