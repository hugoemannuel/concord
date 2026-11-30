package user

import (
	"context"

	"gin-quickstart/backend/internal/cosmetics"

	"github.com/jackc/pgx/v5"
)

// SetDecorationID grava o preset da moldura (nil remove).
func (r *Repository) SetDecorationID(ctx context.Context, id string, presetID *string) (*User, error) {
	return scanUser(r.db.QueryRow(
		ctx,
		`UPDATE users SET avatar_decoration_id = $2, updated_at = NOW() WHERE id = $1 RETURNING `+userColumns,
		id, presetID,
	))
}

// SetNameplate troca a imagem própria da faixa, ajusta o modo
// (cosmetics.ModeAfterSet) e devolve a imagem anterior, numa transação.
func (r *Repository) SetNameplate(ctx context.Context, id string, url *string) (user *User, old *string, err error) {
	err = pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		user, old, err = setNameplateRow(ctx, tx, id, url)
		return err
	})
	return user, old, err
}

func setNameplateRow(ctx context.Context, tx pgx.Tx, id string, url *string) (*User, *string, error) {
	var (
		old  *string
		mode string
	)
	if err := tx.QueryRow(ctx, `SELECT nameplate_url, nameplate_mode FROM users WHERE id = $1 FOR UPDATE`, id).Scan(&old, &mode); err != nil {
		return nil, nil, err
	}
	user, err := scanUser(tx.QueryRow(
		ctx,
		`UPDATE users SET nameplate_url = $2, nameplate_mode = $3, updated_at = NOW() WHERE id = $1 RETURNING `+userColumns,
		id, url, cosmetics.ModeAfterSet(mode, url),
	))
	return user, old, err
}

// SetNameplateMode grava o modo da faixa (o service já validou).
func (r *Repository) SetNameplateMode(ctx context.Context, id, mode string) (*User, error) {
	return scanUser(r.db.QueryRow(
		ctx,
		`UPDATE users SET nameplate_mode = $2, updated_at = NOW() WHERE id = $1 RETURNING `+userColumns,
		id, mode,
	))
}
