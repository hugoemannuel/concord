package user

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// FindByIDs traz as contas pedidas numa consulta só (quem não existe fica de fora).
func (r *Repository) FindByIDs(ctx context.Context, ids []string) ([]*User, error) {
	if len(ids) == 0 {
		return nil, nil
	}
	rows, _ := r.db.Query(ctx, `SELECT `+userColumns+` FROM users WHERE id = ANY($1::uuid[])`, ids)
	users, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (*User, error) { return scanUser(row) })
	if err != nil {
		return nil, fmt.Errorf("ler contas: %w", err)
	}
	return users, nil
}

// FindByIDs traz as contas pedidas numa consulta só.
func (s *Service) FindByIDs(ctx context.Context, ids []string) ([]*User, error) {
	return s.repository.FindByIDs(ctx, ids)
}
