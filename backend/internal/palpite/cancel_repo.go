package palpite

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// Pedidos de cancelamento (cancel.go) no banco: palpite_cancelamentos e
// palpite_cancelamento_respostas. Pedir, responder e o cancelamento final
// travam a linha do palpite primeiro (como a trava e o Settle): dois aceites
// juntos, ou um aceite e um resultado, fazem fila e só um encerra.

// CancelResult: Cancelled se o palpite foi cancelado agora; Balances, o
// saldo novo de quem recebeu os pontos de volta.
type CancelResult struct {
	Cancelled bool
	Balances  map[string]int64
}

type cancelRow struct {
	id  int64
	rec CancelRecord
}

// RequestCancel pede para cancelar o palpite travado. Já há um pendente:
// nada muda. Recusado há menos de CancelWait: ErrCancelWait. Ninguém do
// outro lado: cancela na hora.
func (r *Repository) RequestCancel(ctx context.Context, id, userID string, now time.Time) (CancelResult, error) {
	return r.inLockedTx(ctx, id, func(tx pgx.Tx) (CancelResult, error) {
		last, err := lastCancel(ctx, tx, id)
		if err != nil {
			return CancelResult{}, err
		}
		if last != nil && last.rec.Status == CancelPending {
			return CancelResult{}, nil
		}
		if last != nil && mustWait(&last.rec, now) {
			return CancelResult{}, ErrCancelWait
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO palpite_cancelamentos (palpite_id, pedido_por, lado, criado_em)
			VALUES ($1, (SELECT id FROM users WHERE id = $2), COALESCE((
				SELECT opcao FROM palpite_apostas WHERE palpite_id = $1 AND user_id = $2 AND pontos > 0), ''), $3)`,
			id, userID, now); err != nil {
			return CancelResult{}, fmt.Errorf("pedir cancelamento: %w", err)
		}
		return r.settleIfAgreed(ctx, tx, id, now)
	})
}

// AnswerCancel: quem foi perguntado aceita ou recusa o pedido pendente. Uma
// recusa encerra o pedido; o último aceite cancela o palpite. Aceitar de
// novo não muda nada.
func (r *Repository) AnswerCancel(ctx context.Context, id, userID string, accept bool, now time.Time) (CancelResult, error) {
	return r.inLockedTx(ctx, id, func(tx pgx.Tx) (CancelResult, error) {
		last, err := lastCancel(ctx, tx, id)
		if err != nil {
			return CancelResult{}, err
		}
		if last == nil || last.rec.Status != CancelPending {
			return CancelResult{}, ErrNoRequest
		}
		bets, err := betsOf(ctx, tx, id)
		if err != nil {
			return CancelResult{}, err
		}
		if cancelMine(bets, last.rec, userID) == MineNone || userID == last.rec.By {
			return CancelResult{}, ErrForbidden
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO palpite_cancelamento_respostas (pedido_id, user_id, aceitou) VALUES ($1, $2, $3)
			ON CONFLICT (pedido_id, user_id) DO UPDATE SET aceitou = EXCLUDED.aceitou`, last.id, userID, accept); err != nil {
			return CancelResult{}, fmt.Errorf("responder cancelamento: %w", err)
		}
		if !accept {
			_, err := tx.Exec(ctx, `UPDATE palpite_cancelamentos SET status = 'refused', encerrado_em = $2 WHERE id = $1`, last.id, now)
			return CancelResult{}, err
		}
		return r.settleIfAgreed(ctx, tx, id, now)
	})
}

// SettleAgreedCancel: o tick confere o pendente (quem faltava saiu do
// palpite ou apagou a conta) e cancela se todo mundo que resta aceitou.
func (r *Repository) SettleAgreedCancel(ctx context.Context, id string, now time.Time) (CancelResult, error) {
	res, err := r.inLockedTx(ctx, id, func(tx pgx.Tx) (CancelResult, error) {
		return r.settleIfAgreed(ctx, tx, id, now)
	})
	if errors.Is(err, ErrClosed) {
		return CancelResult{}, nil
	}
	return res, err
}

// inLockedTx roda fn numa transação com a linha do palpite travada e o
// palpite travado (status locked); senão ErrClosed (ou ErrNotFound).
func (r *Repository) inLockedTx(ctx context.Context, id string, fn func(tx pgx.Tx) (CancelResult, error)) (CancelResult, error) {
	if uuid.Validate(id) != nil {
		return CancelResult{}, ErrNotFound
	}
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return CancelResult{}, err
	}
	defer tx.Rollback(ctx)
	var status Status
	err = tx.QueryRow(ctx, `SELECT status FROM palpites WHERE id = $1 FOR UPDATE`, id).Scan(&status)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return CancelResult{}, ErrNotFound
	case err != nil:
		return CancelResult{}, err
	case status != StatusLocked:
		return CancelResult{}, ErrClosed
	}
	res, err := fn(tx)
	if err != nil {
		return CancelResult{}, err
	}
	return res, tx.Commit(ctx)
}

// settleIfAgreed: com o pendente aceito por todo mundo que precisa, marca o
// pedido e cancela o palpite (devolve tudo, como o Settle).
func (r *Repository) settleIfAgreed(ctx context.Context, tx pgx.Tx, id string, now time.Time) (CancelResult, error) {
	last, err := lastCancel(ctx, tx, id)
	if err != nil || last == nil || last.rec.Status != CancelPending {
		return CancelResult{}, err
	}
	bets, err := betsOf(ctx, tx, id)
	if err != nil {
		return CancelResult{}, err
	}
	if acc, need := agreement(bets, last.rec); acc < need {
		return CancelResult{}, nil
	}
	if _, err := tx.Exec(ctx, `UPDATE palpite_cancelamentos SET status = 'accepted', encerrado_em = $2 WHERE id = $1`, last.id, now); err != nil {
		return CancelResult{}, err
	}
	res, err := r.settleTx(ctx, tx, id, StatusLocked, StatusCancelled, "", now)
	return CancelResult{Cancelled: err == nil, Balances: res.Balances}, err
}

// lastCancel: o último pedido do palpite com as respostas (nil se nunca
// houve).
func lastCancel(ctx context.Context, q pgx.Tx, id string) (*cancelRow, error) {
	rows, err := q.Query(ctx, cancelSelect+` WHERE c.palpite_id = $1 GROUP BY c.id ORDER BY c.id DESC LIMIT 1`, id)
	if err != nil {
		return nil, err
	}
	list, err := pgx.CollectRows(rows, scanCancel)
	if err != nil || len(list) == 0 {
		return nil, err
	}
	return &list[0], nil
}

// cancelSelect: o pedido com as respostas (quem aceitou e quem recusou).
const cancelSelect = `
	SELECT c.id, c.palpite_id::text, COALESCE(c.pedido_por::text, ''), c.lado, c.status, c.encerrado_em,
		COALESCE(ARRAY_AGG(r.user_id::text) FILTER (WHERE r.aceitou), '{}'),
		COALESCE(ARRAY_AGG(r.user_id::text) FILTER (WHERE NOT r.aceitou), '{}')
	FROM palpite_cancelamentos c LEFT JOIN palpite_cancelamento_respostas r ON r.pedido_id = c.id`

func scanCancel(row pgx.CollectableRow) (cancelRow, error) {
	var c cancelRow
	var palpiteID string
	var yes, no []string
	err := row.Scan(&c.id, &palpiteID, &c.rec.By, &c.rec.Side, &c.rec.Status, &c.rec.ClosedAt, &yes, &no)
	c.rec.Answers = make(map[string]bool, len(yes)+len(no))
	for _, u := range no {
		c.rec.Answers[u] = false
	}
	for _, u := range yes {
		c.rec.Answers[u] = true
	}
	return c, err
}

// CancelRequests: o último pedido de cada um destes palpites.
func (r *Repository) CancelRequests(ctx context.Context, ids []string) (map[string]CancelRecord, error) {
	rows, err := r.db.Query(ctx, `
		SELECT DISTINCT ON (c.palpite_id) c.palpite_id::text, COALESCE(c.pedido_por::text, ''), c.lado, c.status, c.encerrado_em,
			COALESCE((SELECT ARRAY_AGG(r.user_id::text) FROM palpite_cancelamento_respostas r WHERE r.pedido_id = c.id AND r.aceitou), '{}')
		FROM palpite_cancelamentos c WHERE c.palpite_id = ANY($1::uuid[]) ORDER BY c.palpite_id, c.id DESC`, ids)
	if err != nil {
		return nil, err
	}
	out := map[string]CancelRecord{}
	for rows.Next() {
		var id string
		var rec CancelRecord
		var yes []string
		if err := rows.Scan(&id, &rec.By, &rec.Side, &rec.Status, &rec.ClosedAt, &yes); err != nil {
			rows.Close()
			return nil, err
		}
		rec.Answers = make(map[string]bool, len(yes))
		for _, u := range yes {
			rec.Answers[u] = true
		}
		out[id] = rec
	}
	return out, rows.Err()
}
