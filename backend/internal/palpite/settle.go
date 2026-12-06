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

// Settled: o saldo novo de cada pessoa que recebeu pontos num Settle.
type Settled struct {
	Balances map[string]int64
}

// Settle encerra o palpite numa transação: trava a linha, confere que o
// status ainda é from (senão ErrStale: outra ação chegou antes, e nada é
// pago de novo), grava to e a vencedora, e paga o bolo (Payouts) ou devolve
// tudo (cancelado). Cada pagamento é um lançamento no razão único, na mesma
// transação, com chave única palpite_premio:<palpite>:<pessoa> ou
// palpite_devolucao:<palpite>:<pessoa>; o pago fica também na aposta.
func (r *Repository) Settle(ctx context.Context, palpiteID string, from, to Status, winner string, now time.Time) (Settled, error) {
	if !CanMove(from, to) || to == StatusLocked || (to == StatusResolved) != ValidOption(winner) {
		return Settled{}, ErrInvalid
	}
	if uuid.Validate(palpiteID) != nil {
		return Settled{}, ErrNotFound
	}
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return Settled{}, err
	}
	defer tx.Rollback(ctx)
	res, err := r.settleTx(ctx, tx, palpiteID, from, to, winner, now)
	if err != nil {
		return Settled{}, err
	}
	return res, tx.Commit(ctx)
}

func (r *Repository) settleTx(ctx context.Context, tx pgx.Tx, palpiteID string, from, to Status, winner string, now time.Time) (Settled, error) {
	var status Status
	var question string
	err := tx.QueryRow(ctx, `SELECT status, pergunta FROM palpites WHERE id = $1 FOR UPDATE`, palpiteID).Scan(&status, &question)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return Settled{}, ErrNotFound
	case err != nil:
		return Settled{}, err
	case status != from:
		return Settled{}, ErrStale
	}
	if _, err := tx.Exec(ctx, `
		UPDATE palpites SET status = $2, vencedora = $3, resolvido_em = $4, travado_em = COALESCE(travado_em, $4)
		WHERE id = $1`, palpiteID, string(to), winner, now); err != nil {
		return Settled{}, fmt.Errorf("encerrar palpite: %w", err)
	}
	// O pedido de cancelamento pendente some com o fim do palpite.
	if _, err := tx.Exec(ctx, `
		UPDATE palpite_cancelamentos SET status = 'closed', encerrado_em = $2
		WHERE palpite_id = $1 AND status = 'pending'`, palpiteID, now); err != nil {
		return Settled{}, fmt.Errorf("fechar pedido de cancelamento: %w", err)
	}
	bets, err := betsOf(ctx, tx, palpiteID)
	if err != nil {
		return Settled{}, err
	}
	return r.payAll(ctx, tx, palpiteID, question, bets, winner)
}

func betsOf(ctx context.Context, tx pgx.Tx, palpiteID string) ([]Bet, error) {
	rows, err := tx.Query(ctx, `SELECT user_id::text, opcao, pontos, manter FROM palpite_apostas WHERE palpite_id = $1`, palpiteID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, scanBet)
}

func scanBet(row pgx.CollectableRow) (Bet, error) {
	var b Bet
	err := row.Scan(&b.UserID, &b.Option, &b.Points, &b.Keep)
	return b, err
}

// payAll lança e credita cada pagamento, em ordem de pessoa (dois
// encerramentos juntos travam os saldos na mesma ordem: sem deadlock).
func (r *Repository) payAll(ctx context.Context, tx pgx.Tx, palpiteID, question string, bets []Bet, winner string) (Settled, error) {
	pay := Payouts(bets, winner)
	kind := payoutKind(bets, winner)
	users := make([]string, 0, len(pay))
	for u, pts := range pay {
		if pts > 0 {
			users = append(users, u)
		}
	}
	slices.Sort(users)
	res := Settled{Balances: make(map[string]int64, len(users))}
	for _, u := range users {
		bal, ok, err := r.credit(ctx, tx, u, pay[u], kind, palpiteID+":"+u, question)
		if err != nil {
			return Settled{}, err
		}
		if !ok {
			continue
		}
		res.Balances[u] = bal
		if _, err := tx.Exec(ctx, `UPDATE palpite_apostas SET pago = $3 WHERE palpite_id = $1 AND user_id = $2`, palpiteID, u, pay[u]); err != nil {
			return Settled{}, fmt.Errorf("pago de %s: %w", u, err)
		}
	}
	return res, nil
}

// payoutKind: devolução quando ninguém perde nada de verdade (cancelado ou
// ninguém no lado vencedor); prêmio no resto.
func payoutKind(bets []Bet, winner string) string {
	if winner == "" {
		return ledgerRefund
	}
	for _, b := range bets {
		if b.Option == winner {
			return ledgerPayout
		}
	}
	return ledgerRefund
}
