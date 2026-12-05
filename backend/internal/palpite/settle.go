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
// tudo (cancelado). Cada pagamento tem chave única
// premio:<palpite>:<pessoa> ou devolucao:<palpite>:<pessoa>.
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
	res, err := settleTx(ctx, tx, palpiteID, from, to, winner, now)
	if err != nil {
		return Settled{}, err
	}
	return res, tx.Commit(ctx)
}

func settleTx(ctx context.Context, tx pgx.Tx, palpiteID string, from, to Status, winner string, now time.Time) (Settled, error) {
	var status Status
	err := tx.QueryRow(ctx, `SELECT status FROM palpites WHERE id = $1 FOR UPDATE`, palpiteID).Scan(&status)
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
	return payAll(ctx, tx, palpiteID, bets, winner)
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
func payAll(ctx context.Context, tx pgx.Tx, palpiteID string, bets []Bet, winner string) (Settled, error) {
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
		ok, err := insertEntry(ctx, tx, u, kind, pay[u], palpiteID, kind+":"+palpiteID+":"+u)
		if err != nil {
			return Settled{}, err
		}
		if !ok {
			continue
		}
		if res.Balances[u], err = addPoints(ctx, tx, u, int64(pay[u])); err != nil {
			return Settled{}, err
		}
	}
	return res, nil
}

// payoutKind: devolução quando ninguém perde nada de verdade (cancelado ou
// ninguém no lado vencedor); prêmio no resto.
func payoutKind(bets []Bet, winner string) string {
	if winner == "" {
		return "devolucao"
	}
	for _, b := range bets {
		if b.Option == winner {
			return "premio"
		}
	}
	return "devolucao"
}
