package user

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Mídia do perfil: cada setter troca a URL de uma coluna e devolve a anterior
// (para quem chama apagar o arquivo antigo).

// SetAvatar troca a URL do avatar e devolve a anterior (para apagar o arquivo).
func (r *Repository) SetAvatar(ctx context.Context, id string, url *string) (*User, *string, error) {
	return r.swapMedia(ctx, id, "avatar_url", url)
}

// SetBanner troca a URL do banner e devolve a anterior.
func (r *Repository) SetBanner(ctx context.Context, id string, url *string) (*User, *string, error) {
	return r.swapMedia(ctx, id, "banner_url", url)
}

// SetEntranceSound troca a URL do som de entrada e devolve a anterior.
func (r *Repository) SetEntranceSound(ctx context.Context, id string, url *string) (*User, *string, error) {
	return r.swapMedia(ctx, id, "entrance_sound_url", url)
}

// SetExitSound troca a URL do som de saída e devolve a anterior.
func (r *Repository) SetExitSound(ctx context.Context, id string, url *string) (*User, *string, error) {
	return r.swapMedia(ctx, id, "exit_sound_url", url)
}

// SetLiveSound troca a URL do som da live e devolve a anterior.
func (r *Repository) SetLiveSound(ctx context.Context, id string, url *string) (*User, *string, error) {
	return r.swapMedia(ctx, id, "live_sound_url", url)
}

// swapMedia lê a URL antiga e grava a nova na mesma transação. column vem
// sempre de SetAvatar/SetBanner/SetEntranceSound/SetExitSound/SetDecoration, nunca do
// cliente.
func (r *Repository) swapMedia(ctx context.Context, id, column string, url *string) (*User, *string, error) {
	return swapColumn(ctx, r.db, id, column, url)
}

// swapColumn é o swapMedia de qualquer coluna que pode ser nula (a música da
// nota guarda um objeto, não só a URL).
func swapColumn[T any](ctx context.Context, db *pgxpool.Pool, id, column string, value *T) (user *User, old *T, err error) {
	err = pgx.BeginFunc(ctx, db, func(tx pgx.Tx) (err error) {
		user, old, err = swapColumnIn(ctx, tx, id, column, value)
		return err
	})
	if err != nil {
		return nil, nil, err
	}
	return user, old, nil
}

// swapColumnIn: FOR UPDATE segura a linha, para duas trocas juntas não devolverem a mesma antiga.
func swapColumnIn[T any](ctx context.Context, tx pgx.Tx, id, column string, value *T) (*User, *T, error) {
	var old *T
	if err := tx.QueryRow(ctx, `SELECT `+column+` FROM users WHERE id = $1 FOR UPDATE`, id).Scan(&old); err != nil {
		return nil, nil, err
	}
	user, err := scanUser(tx.QueryRow(
		ctx,
		`UPDATE users SET `+column+` = $2, updated_at = NOW() WHERE id = $1 RETURNING `+userColumns,
		id,
		value,
	))
	return user, old, err
}
