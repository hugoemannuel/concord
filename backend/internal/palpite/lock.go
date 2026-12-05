package palpite

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// Locked: OK se a trava foi agora (o palpite estava aberto); Balances, o
// saldo novo de quem recebeu o excesso de volta.
type Locked struct {
	OK       bool
	Balances map[string]int64
}

// Lock trava um palpite aberto e, na mesma transação, devolve o excesso do
// lado mais pesado (Returns): o que fica no palpite diminui, o que voltou
// fica em devolvido e cada devolução é um lançamento excedente:<palpite>:
// <pessoa>. A linha do palpite fica travada: duas travas juntas (ou uma
// trava e um palpite) fazem fila e só a primeira devolve.
func (r *Repository) Lock(ctx context.Context, id string, at time.Time) (Locked, error) {
	if uuid.Validate(id) != nil {
		return Locked{}, nil
	}
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return Locked{}, err
	}
	defer tx.Rollback(ctx)
	res, err := lockTx(ctx, tx, id, at)
	if err != nil || !res.OK {
		return Locked{}, err
	}
	return res, tx.Commit(ctx)
}

func lockTx(ctx context.Context, tx pgx.Tx, id string, at time.Time) (Locked, error) {
	var status Status
	err := tx.QueryRow(ctx, `SELECT status FROM palpites WHERE id = $1 FOR UPDATE`, id).Scan(&status)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && status != StatusOpen) {
		return Locked{}, nil
	}
	if err != nil {
		return Locked{}, err
	}
	if _, err := tx.Exec(ctx, `UPDATE palpites SET status = 'locked', travado_em = $2 WHERE id = $1`, id, at); err != nil {
		return Locked{}, fmt.Errorf("travar palpite: %w", err)
	}
	bets, err := betsOf(ctx, tx, id)
	if err != nil {
		return Locked{}, err
	}
	bal, err := returnExcess(ctx, tx, id, Returns(bets))
	return Locked{OK: true, Balances: bal}, err
}

// returnExcess devolve back[pessoa] a cada um, em ordem de pessoa (como o
// payAll: duas travas juntas pegam os saldos na mesma ordem).
func returnExcess(ctx context.Context, tx pgx.Tx, id string, back map[string]int) (map[string]int64, error) {
	users := make([]string, 0, len(back))
	for u := range back {
		users = append(users, u)
	}
	slices.Sort(users)
	out := make(map[string]int64, len(users))
	for _, u := range users {
		ok, err := insertEntry(ctx, tx, u, "excedente", back[u], id, "excedente:"+id+":"+u)
		if err != nil {
			return nil, err
		}
		if !ok {
			continue
		}
		if _, err := tx.Exec(ctx, `
			UPDATE palpite_apostas SET pontos = pontos - $3, devolvido = devolvido + $3
			WHERE palpite_id = $1 AND user_id = $2`, id, u, back[u]); err != nil {
			return nil, fmt.Errorf("excesso de %s: %w", u, err)
		}
		if out[u], err = addPoints(ctx, tx, u, int64(back[u])); err != nil {
			return nil, err
		}
	}
	return out, nil
}

// SetExcess troca a escolha do excesso de quem já palpitou, só enquanto os
// palpites estão abertos (depois da trava ninguém tira pontos vendo o jogo).
func (r *Repository) SetExcess(ctx context.Context, palpiteID, userID string, keep bool, now time.Time) error {
	if uuid.Validate(palpiteID) != nil {
		return ErrNotFound
	}
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := lockOpen(ctx, tx, palpiteID, now); err != nil {
		return err
	}
	tag, err := tx.Exec(ctx, `UPDATE palpite_apostas SET manter = $3 WHERE palpite_id = $1 AND user_id = $2`, palpiteID, userID, keep)
	if err != nil {
		return fmt.Errorf("escolha do excesso: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNoBet
	}
	return tx.Commit(ctx)
}
