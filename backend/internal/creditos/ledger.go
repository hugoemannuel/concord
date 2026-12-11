package creditos

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// Commit aplica uma mudança (Plan) numa transação só: trava a recarga,
// confere que o status ainda é from (senão ErrStale: alguém aplicou antes),
// grava status e pagamento, insere os lançamentos (a chave única descarta o
// que já entrou) e soma no saldo. Os lançamentos vão para o dono ou, no
// presente, para quem ganhou. Presente cuja conta de quem ganhou saiu antes
// do crédito vira recarga de quem pagou (payerIfGiftless). Sem a conta de
// quem recebe (excluída), os lançamentos entram sem saldo.
func (r *Repository) Commit(ctx context.Context, topUpID string, from Status, c Change) (Committed, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return Committed{}, err
	}
	defer tx.Rollback(ctx)
	res, err := commitTx(ctx, tx, topUpID, from, c)
	if err != nil {
		return Committed{}, err
	}
	return res, tx.Commit(ctx)
}

func commitTx(ctx context.Context, tx pgx.Tx, topUpID string, from Status, c Change) (Committed, error) {
	res, credited, err := lockTopUp(ctx, tx, topUpID, from)
	if err != nil {
		return res, err
	}
	if credited == nil && res.UserID != "" {
		var own bool
		if c, own, err = payerIfGiftless(ctx, tx, topUpID, from, c); err != nil {
			return res, err
		}
		if own {
			credited, res.CreditedTo = &res.UserID, res.UserID
		}
	}
	if err := applyTopUp(ctx, tx, topUpID, c); err != nil {
		return res, err
	}
	if c.Status != "" && c.Status != from {
		res.Status, res.StatusChanged, res.Reason = c.Status, true, c.Reason
	}
	if res.Inserted, err = insertEntries(ctx, tx, credited, topUpID, c.Entries); err != nil {
		return res, err
	}
	if res.CreditedCents, err = addCredited(ctx, tx, topUpID, res.CreditedCents, res.Inserted); err != nil {
		return res, err
	}
	res.Balance, err = addBalance(ctx, tx, credited, sumOf(res.Inserted))
	return res, err
}

// lockTopUp trava a recarga e confere o status. Devolve o dono (UserID), o
// que já entrou dela (CreditedCents) e de quem é o razão que recebe os
// lançamentos (credited: o dono ou, no presente, o beneficiário; nil sem
// conta).
func lockTopUp(ctx context.Context, tx pgx.Tx, topUpID string, from Status) (Committed, *string, error) {
	var res Committed
	var owner, credited *string
	err := tx.QueryRow(ctx, `
		SELECT status, user_id::text, CASE WHEN presente THEN beneficiario_id::text ELSE user_id::text END, creditado_centavos
		FROM creditos_recargas WHERE id = $1 FOR UPDATE`, topUpID).Scan(&res.Status, &owner, &credited, &res.CreditedCents)
	if errors.Is(err, pgx.ErrNoRows) {
		return res, nil, ErrNotFound
	}
	if err != nil {
		return res, nil, err
	}
	if res.Status != from {
		return res, nil, ErrStale
	}
	res.UserID, res.CreditedTo = deref(owner), deref(credited)
	return res, credited, nil
}

// payerIfGiftless: presente cuja conta de quem ganhou saiu antes do
// crédito (a recarga ainda não foi paga) vira recarga comum de quem pagou:
// deixa de ser presente, e o crédito, os estornos e as disputas depois
// ficam com ele (tipo recarga, sem contraparte). own diz se virou.
func payerIfGiftless(ctx context.Context, tx pgx.Tx, topUpID string, from Status, c Change) (Change, bool, error) {
	if settled(from) || len(c.Entries) == 0 {
		return c, false, nil
	}
	tag, err := tx.Exec(ctx, `
		UPDATE creditos_recargas SET presente = FALSE WHERE id = $1 AND presente AND beneficiario_id IS NULL`, topUpID)
	if err != nil {
		return c, false, fmt.Errorf("presente sem quem ganhou: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return c, false, nil
	}
	return asOwnTopUp(c), true, nil
}

// asOwnTopUp: os lançamentos como de uma recarga comum (o crédito é
// recarga, sem contraparte nem mensagem).
func asOwnTopUp(c Change) Change {
	entries := make([]Entry, len(c.Entries))
	for i, e := range c.Entries {
		if e.Kind == KindGift {
			e.Kind = KindTopUp
		}
		e.CounterpartID, e.Message = "", ""
		entries[i] = e
	}
	c.Entries = entries
	return c
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

// applyTopUp grava status (com o motivo), pagamento e estornado. O que já
// está gravado do pagamento (referência, método, pago_em) fica.
func applyTopUp(ctx context.Context, tx pgx.Tx, id string, c Change) error {
	_, err := tx.Exec(ctx, `
		UPDATE creditos_recargas SET
			status = COALESCE(NULLIF($2, ''), status),
			motivo = CASE WHEN $2 = '' THEN motivo ELSE $7 END,
			pagamento_ref = COALESCE(pagamento_ref, NULLIF($3, '')),
			metodo = COALESCE(metodo, NULLIF($4, '')),
			pago_em = COALESCE(pago_em, $5),
			estornado_centavos = $6
		WHERE id = $1`, id, string(c.Status), c.PaymentRef, c.Method, c.PaidAt, c.RefundedCents, c.Reason)
	if err != nil {
		return fmt.Errorf("atualizar recarga: %w", err)
	}
	return nil
}

// addCredited soma em creditado_centavos os créditos da recarga que
// entraram de fato (recarga ou presente; a chave repetida não volta em
// inserted) e devolve o total. O CHECK do banco recusa passar do valor.
func addCredited(ctx context.Context, tx pgx.Tx, topUpID string, current int, inserted []Entry) (int, error) {
	added := 0
	for _, e := range inserted {
		if e.Kind == KindTopUp || e.Kind == KindGift {
			added += e.AmountCents
		}
	}
	if added == 0 {
		return current, nil
	}
	var total int
	err := tx.QueryRow(ctx, `UPDATE creditos_recargas SET creditado_centavos = creditado_centavos + $2 WHERE id = $1
		RETURNING creditado_centavos`, topUpID, added).Scan(&total)
	if err != nil {
		return current, fmt.Errorf("crédito da recarga: %w", err)
	}
	return total, nil
}

// insertEntries insere os lançamentos novos; chave repetida não entra e
// não volta em inserted.
func insertEntries(ctx context.Context, tx pgx.Tx, owner *string, topUpID string, entries []Entry) ([]Entry, error) {
	var inserted []Entry
	for _, e := range entries {
		if e.AmountCents == 0 {
			continue
		}
		err := tx.QueryRow(ctx, `
			INSERT INTO creditos_lancamentos (user_id, tipo, valor_centavos, recarga_id, chave, descricao, contraparte_id, mensagem)
			VALUES ($1, $2, $3, $4, $5, $6, NULLIF($7, '')::uuid, $8)
			ON CONFLICT (chave) DO NOTHING RETURNING id, criado_em`,
			owner, string(e.Kind), e.AmountCents, topUpID, e.Key, e.Description, e.CounterpartID, e.Message).Scan(&e.ID, &e.CreatedAt)
		if errors.Is(err, pgx.ErrNoRows) {
			continue
		}
		if err != nil {
			return nil, fmt.Errorf("lançamento %s: %w", e.Key, err)
		}
		e.TopUpID = topUpID
		inserted = append(inserted, e)
	}
	return inserted, nil
}

func sumOf(entries []Entry) int64 {
	var sum int64
	for _, e := range entries {
		sum += int64(e.AmountCents)
	}
	return sum
}

// addBalance soma delta no saldo e devolve o saldo novo (0 sem dono).
func addBalance(ctx context.Context, tx pgx.Tx, owner *string, delta int64) (int64, error) {
	if owner == nil {
		return 0, nil
	}
	var bal int64
	err := tx.QueryRow(ctx, `
		INSERT INTO creditos_saldos (user_id, saldo_centavos, atualizado_em) VALUES ($1, $2, NOW())
		ON CONFLICT (user_id) DO UPDATE SET
			saldo_centavos = creditos_saldos.saldo_centavos + EXCLUDED.saldo_centavos,
			atualizado_em = CASE WHEN EXCLUDED.saldo_centavos = 0 THEN creditos_saldos.atualizado_em ELSE NOW() END
		RETURNING saldo_centavos`, *owner, delta).Scan(&bal)
	return bal, err
}

// Debit gasta créditos: trava o saldo da pessoa, confere que cobre e grava
// o lançamento "gasto" com a chave dada, guardada como
// gasto:<pessoa>:<chave> (a chave vale só para a pessoa e nunca colide com
// as das recargas). A mesma chave e o mesmo valor de novo devolvem o saldo
// atual sem gastar outra vez; com outro valor, ErrKeyReused. Saldo menor
// que cents: ErrInsufficient.
func (r *Repository) Debit(ctx context.Context, userID string, cents int, key, description string) (int64, error) {
	if cents <= 0 {
		return 0, ErrInvalidAmount
	}
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)
	bal, err := debitTx(ctx, tx, userID, cents, key, description)
	if err != nil {
		return 0, err
	}
	return bal, tx.Commit(ctx)
}

func debitTx(ctx context.Context, tx pgx.Tx, userID string, cents int, key, description string) (int64, error) {
	if _, err := tx.Exec(ctx, `INSERT INTO creditos_saldos (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, userID); err != nil {
		return 0, err
	}
	var bal int64
	if err := tx.QueryRow(ctx, `SELECT saldo_centavos FROM creditos_saldos WHERE user_id = $1 FOR UPDATE`, userID).Scan(&bal); err != nil {
		return 0, err
	}
	key = spendKey(userID, key)
	used, err := spentBefore(ctx, tx, key, cents)
	if err != nil || used {
		return bal, err
	}
	if bal < int64(cents) {
		return bal, ErrInsufficient
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO creditos_lancamentos (user_id, tipo, valor_centavos, chave, descricao)
		VALUES ($1, 'gasto', $2, $3, $4)`, userID, -cents, key, description); err != nil {
		return 0, fmt.Errorf("lançamento %s: %w", key, err)
	}
	return addBalance(ctx, tx, &userID, -int64(cents))
}

// spendKey: a chave do gasto como fica no razão.
func spendKey(userID, key string) string {
	return "gasto:" + userID + ":" + key
}

// spentBefore: o gasto com essa chave já entrou (mesmo valor) ou a chave já
// foi usada com outro valor (ErrKeyReused).
func spentBefore(ctx context.Context, tx pgx.Tx, key string, cents int) (bool, error) {
	var amount int
	err := tx.QueryRow(ctx, `SELECT valor_centavos FROM creditos_lancamentos WHERE chave = $1`, key).Scan(&amount)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return false, nil
	case err != nil:
		return false, err
	case amount != -cents:
		return true, ErrKeyReused
	}
	return true, nil
}
