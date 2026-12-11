package palpite

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// Os pontos moram no razão único (Wallet, wallet.go): cada movimento de um
// palpite é um lançamento com chave única, gravado na mesma transação que
// muda o palpite (a linha do palpite travada primeiro, depois o saldo).

// Balance: o saldo de pontos da pessoa, em centavos (0 sem lançamento).
func (r *Repository) Balance(ctx context.Context, userID string) (int64, error) {
	return r.wallet.Balance(ctx, nil, userID)
}

// GrantInitial dá os 1.000 pontos iniciais uma vez por conta (ajuste com a
// chave ajuste:pontos_iniciais:<pessoa>, a mesma que a migration 000238
// gravou para quem já tinha ganhado); true se deu agora.
func (r *Repository) GrantInitial(ctx context.Context, userID string) (bool, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return false, err
	}
	defer tx.Rollback(ctx)
	_, ok, err := r.wallet.Credit(ctx, tx, userID, toCents(InitialPoints), ledgerAdjust, "pontos_iniciais:"+userID, "Pontos iniciais")
	if err != nil || !ok {
		return false, err
	}
	return true, tx.Commit(ctx)
}

// Stake põe in.Points na opção do palpite numa transação: trava o palpite,
// exige aberto e no prazo, o mesmo lado de antes, pelo menos MinStake a
// cada vez (sem teto: o limite é o saldo) e saldo que cubra. A escolha do
// excesso vale se veio (sem ela, aposta nova retira e aumentar não muda a
// escolha). Devolve o saldo novo, em centavos.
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
	bal, err := r.stakeTx(ctx, tx, palpiteID, userID, in.Option, in.Points, keep, now)
	if err != nil {
		return 0, err
	}
	return bal, tx.Commit(ctx)
}

func (r *Repository) stakeTx(ctx context.Context, tx pgx.Tx, palpiteID, userID, option string, points int, keep *bool, now time.Time) (int64, error) {
	question, err := lockOpen(ctx, tx, palpiteID, now)
	if err != nil {
		return 0, err
	}
	prev, err := previousStake(ctx, tx, palpiteID, userID, option)
	if err != nil {
		return 0, err
	}
	if err := checkStake(points); err != nil {
		return 0, err
	}
	ref := fmt.Sprintf("%s:%s:%d", palpiteID, userID, prev)
	bal, ok, err := r.wallet.Debit(ctx, tx, userID, toCents(points), ledgerStake, ref, question)
	if err != nil {
		return 0, err
	}
	if !ok {
		return 0, ErrInsufficientPoints
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO palpite_apostas (palpite_id, user_id, opcao, pontos, manter) VALUES ($1, $2, $3, $4, COALESCE($5, FALSE))
		ON CONFLICT (palpite_id, user_id) DO UPDATE SET pontos = palpite_apostas.pontos + EXCLUDED.pontos,
			manter = COALESCE($5, palpite_apostas.manter)`,
		palpiteID, userID, option, points, keep)
	return bal, err
}

// checkStake: cada palpite (o primeiro e cada aumento) é de pelo menos
// MinStake pontos. O que não cabe em centavos é mais do que qualquer saldo.
func checkStake(points int) error {
	switch {
	case points < MinStake:
		return ErrStakeLimit
	case points > maxPoints:
		return ErrInsufficientPoints
	}
	return nil
}

// lockOpen trava o palpite, confere que ainda aceita palpites e devolve a
// pergunta (a descrição dos lançamentos no extrato).
func lockOpen(ctx context.Context, tx pgx.Tx, palpiteID string, now time.Time) (string, error) {
	var status Status
	var closes time.Time
	var question string
	err := tx.QueryRow(ctx, `SELECT status, fecha_em, pergunta FROM palpites WHERE id = $1 FOR UPDATE`, palpiteID).Scan(&status, &closes, &question)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return "", ErrNotFound
	case err != nil:
		return "", err
	case status != StatusOpen || !now.Before(closes):
		return "", ErrClosed
	}
	return question, nil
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

// credit lança um pagamento de pontos (prêmio, devolução, sobra) na
// transação do palpite. ok=false: a chave já existia (já pago antes).
func (r *Repository) credit(ctx context.Context, tx pgx.Tx, userID string, points int, kind, ref, question string) (int64, bool, error) {
	return r.wallet.Credit(ctx, tx, userID, toCents(points), kind, ref, question)
}
