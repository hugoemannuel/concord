package palpite

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// O razão de pontos: cada mudança de saldo é um lançamento com chave única
// (palpite_pontos_lancamentos) e o saldo (palpite_pontos_saldos, nunca
// negativo) muda na mesma transação. Mesmo desenho do creditos, tabelas
// próprias: pontos não se compram, não se transferem e não viram crédito.

// Points: o saldo de pontos da pessoa (0 se ela nunca teve lançamento).
func (r *Repository) Points(ctx context.Context, userID string) (int64, error) {
	var bal int64
	err := r.db.QueryRow(ctx, `SELECT COALESCE((SELECT pontos FROM palpite_pontos_saldos WHERE user_id = $1), 0)`, userID).Scan(&bal)
	return bal, err
}

// GrantInitial dá os 1.000 pontos iniciais uma vez por conta; true se deu agora.
func (r *Repository) GrantInitial(ctx context.Context, userID string) (bool, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return false, err
	}
	defer tx.Rollback(ctx)
	ok, err := insertEntry(ctx, tx, userID, "inicial", InitialPoints, "", "inicial:"+userID)
	if err != nil || !ok {
		return false, err
	}
	if _, err := addPoints(ctx, tx, userID, InitialPoints); err != nil {
		return false, err
	}
	return true, tx.Commit(ctx)
}

// Stake põe in.Points na opção do palpite numa transação: trava o palpite,
// exige aberto e no prazo, o mesmo lado de antes, a soma entre 10 e 500 e
// saldo que cubra. A escolha do excesso vale se veio (sem ela, aposta nova
// retira e aumentar não muda a escolha). Devolve o saldo novo.
func (r *Repository) Stake(ctx context.Context, palpiteID, userID string, in StakeInput, now time.Time) (int64, error) {
	keep, ok := parseExcess(in.Excess)
	if !ok {
		return 0, ErrInvalid
	}
	if uuid.Validate(palpiteID) != nil {
		return 0, ErrNotFound
	}
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)
	bal, err := stakeTx(ctx, tx, palpiteID, userID, in.Option, in.Points, keep, now)
	if err != nil {
		return 0, err
	}
	return bal, tx.Commit(ctx)
}

func stakeTx(ctx context.Context, tx pgx.Tx, palpiteID, userID, option string, points int, keep *bool, now time.Time) (int64, error) {
	if err := lockOpen(ctx, tx, palpiteID, now); err != nil {
		return 0, err
	}
	prev, err := previousStake(ctx, tx, palpiteID, userID, option)
	if err != nil {
		return 0, err
	}
	if points <= 0 || prev+points < MinStake || prev+points > MaxStake {
		return 0, ErrStakeLimit
	}
	bal, err := debit(ctx, tx, userID, points)
	if err != nil {
		return 0, err
	}
	key := fmt.Sprintf("aposta:%s:%s:%d", palpiteID, userID, prev)
	if _, err := insertEntry(ctx, tx, userID, "aposta", -points, palpiteID, key); err != nil {
		return 0, err
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO palpite_apostas (palpite_id, user_id, opcao, pontos, manter) VALUES ($1, $2, $3, $4, COALESCE($5, FALSE))
		ON CONFLICT (palpite_id, user_id) DO UPDATE SET pontos = palpite_apostas.pontos + EXCLUDED.pontos,
			manter = COALESCE($5, palpite_apostas.manter)`,
		palpiteID, userID, option, points, keep)
	return bal, err
}

// lockOpen trava o palpite e confere que ainda aceita palpites.
func lockOpen(ctx context.Context, tx pgx.Tx, palpiteID string, now time.Time) error {
	var status Status
	var closes time.Time
	err := tx.QueryRow(ctx, `SELECT status, fecha_em FROM palpites WHERE id = $1 FOR UPDATE`, palpiteID).Scan(&status, &closes)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return ErrNotFound
	case err != nil:
		return err
	case status != StatusOpen || !now.Before(closes):
		return ErrClosed
	}
	return nil
}

// previousStake: quanto a pessoa já pôs (0 se nada); outro lado é ErrWrongSide.
func previousStake(ctx context.Context, tx pgx.Tx, palpiteID, userID, option string) (int, error) {
	var side string
	var prev int
	err := tx.QueryRow(ctx, `SELECT opcao, pontos FROM palpite_apostas WHERE palpite_id = $1 AND user_id = $2`, palpiteID, userID).
		Scan(&side, &prev)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return 0, nil
	case err != nil:
		return 0, err
	case side != option:
		return 0, ErrWrongSide
	}
	return prev, nil
}

// debit tira points do saldo só se cobrir (a linha do saldo fica travada
// até o fim da transação; quem chega junto espera e vê o saldo novo).
func debit(ctx context.Context, tx pgx.Tx, userID string, points int) (int64, error) {
	var bal int64
	err := tx.QueryRow(ctx, `
		UPDATE palpite_pontos_saldos SET pontos = pontos - $2, atualizado_em = NOW()
		WHERE user_id = $1 AND pontos >= $2 RETURNING pontos`, userID, points).Scan(&bal)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, ErrInsufficientPoints
	}
	return bal, err
}

// insertEntry grava um lançamento; chave repetida não entra (false). Conta
// que não existe mais fica com user_id nulo no razão.
func insertEntry(ctx context.Context, tx pgx.Tx, userID, kind string, points int, palpiteID, key string) (bool, error) {
	tag, err := tx.Exec(ctx, `
		INSERT INTO palpite_pontos_lancamentos (user_id, tipo, pontos, palpite_id, chave)
		VALUES ((SELECT id FROM users WHERE id = $1), $2, $3, NULLIF($4, '')::uuid, $5)
		ON CONFLICT (chave) DO NOTHING`, userID, kind, points, palpiteID, key)
	if err != nil {
		return false, fmt.Errorf("lançamento %s: %w", key, err)
	}
	return tag.RowsAffected() == 1, nil
}

// addPoints soma delta (>= 0) no saldo e devolve o saldo novo.
func addPoints(ctx context.Context, tx pgx.Tx, userID string, delta int64) (int64, error) {
	var bal int64
	err := tx.QueryRow(ctx, `
		INSERT INTO palpite_pontos_saldos (user_id, pontos) VALUES ($1, $2)
		ON CONFLICT (user_id) DO UPDATE SET pontos = palpite_pontos_saldos.pontos + EXCLUDED.pontos, atualizado_em = NOW()
		RETURNING pontos`, userID, delta).Scan(&bal)
	return bal, err
}
