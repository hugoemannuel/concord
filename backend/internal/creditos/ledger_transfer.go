package creditos

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// TransferRequest: uma transferência já validada pelo serviço.
type TransferRequest struct {
	From, To string
	Cents    int
	Message  string
	Key      string
}

// Transferred: o lançamento de quem enviou (com a contraparte) e os dois
// saldos depois. Received: o lançamento de quem recebeu (o aviso de
// presente; vazio na repetição). Replayed: a chave já tinha sido usada com
// os mesmos valores e nada se moveu agora.
type Transferred struct {
	Entry       Entry
	Received    Entry
	FromBalance int64
	ToBalance   int64
	Replayed    bool
}

// Transfer move pontos de uma pessoa para outra numa transação só: trava
// as duas linhas de saldo sempre na mesma ordem (por id, para duas
// transferências cruzadas não se travarem), confere com elas travadas se o
// saldo de quem envia cobre o valor (qualquer ponto do saldo pode ser
// enviado, ADR 0088), grava os dois lançamentos
// (transferencia:<de>:<chave>:out e :in) e soma nos dois saldos. A mesma
// chave do mesmo remetente com a mesma pessoa e o mesmo valor devolve o
// resultado da primeira vez sem mover nada; com outros valores,
// ErrKeyReused.
func (r *Repository) Transfer(ctx context.Context, req TransferRequest) (Transferred, error) {
	if req.Cents <= 0 {
		return Transferred{}, ErrInvalidAmount
	}
	if req.From == req.To {
		return Transferred{}, ErrSameUser
	}
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return Transferred{}, err
	}
	defer tx.Rollback(ctx)
	res, err := transferTx(ctx, tx, req)
	if err != nil {
		return Transferred{}, err
	}
	return res, tx.Commit(ctx)
}

func transferTx(ctx context.Context, tx pgx.Tx, req TransferRequest) (Transferred, error) {
	bal, err := lockBalances(ctx, tx, req.From, req.To)
	if err != nil {
		return Transferred{}, err
	}
	res := Transferred{FromBalance: bal[req.From], ToBalance: bal[req.To]}
	outKey, inKey := transferKeys(req.From, req.Key)
	if prev, found, err := replayedTransfer(ctx, tx, outKey, req); found || err != nil {
		res.Entry, res.Replayed = prev, found
		return res, err
	}
	if res.FromBalance < int64(req.Cents) {
		return res, ErrInsufficient
	}
	return moveCredits(ctx, tx, req, outKey, inKey)
}

// replayedTransfer: o lançamento de saída com essa chave, se já existe
// (found). Com outra pessoa ou outro valor, ErrKeyReused.
func replayedTransfer(ctx context.Context, tx pgx.Tx, outKey string, req TransferRequest) (Entry, bool, error) {
	prev, err := entryByKey(ctx, tx, outKey)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return Entry{}, false, nil
	case err != nil:
		return Entry{}, false, err
	case prev.AmountCents != -req.Cents || prev.CounterpartID != req.To:
		return Entry{}, false, ErrKeyReused
	}
	return prev, true, nil
}

// moveCredits grava os dois lançamentos e soma nos dois saldos (as linhas
// já travadas).
func moveCredits(ctx context.Context, tx pgx.Tx, req TransferRequest, outKey, inKey string) (Transferred, error) {
	var res Transferred
	if err := insertTransferEntry(ctx, tx, req.From, req.To, KindTransferOut, -req.Cents, outKey, req.Message); err != nil {
		return res, err
	}
	if err := insertTransferEntry(ctx, tx, req.To, req.From, KindTransferIn, req.Cents, inKey, req.Message); err != nil {
		return res, err
	}
	var err error
	if res.FromBalance, err = addBalance(ctx, tx, &req.From, -int64(req.Cents)); err != nil {
		return res, err
	}
	if res.ToBalance, err = addBalance(ctx, tx, &req.To, int64(req.Cents)); err != nil {
		return res, err
	}
	if res.Entry, err = entryByKey(ctx, tx, outKey); err != nil {
		return res, err
	}
	res.Received, err = entryByKey(ctx, tx, inKey)
	return res, err
}

// lockBalances cria (se faltar) e trava as linhas de saldo das duas
// pessoas, a de menor id primeiro (a mesma ordem dos pagamentos de um
// palpite), e devolve os saldos.
func lockBalances(ctx context.Context, tx pgx.Tx, a, b string) (map[string]int64, error) {
	first, second := a, b
	if second < first {
		first, second = second, first
	}
	out := make(map[string]int64, 2)
	for _, id := range []string{first, second} {
		if _, err := tx.Exec(ctx, `INSERT INTO creditos_saldos (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, id); err != nil {
			return nil, fmt.Errorf("saldo de %s: %w", id, err)
		}
		var bal int64
		if err := tx.QueryRow(ctx, `SELECT saldo_centavos FROM creditos_saldos WHERE user_id = $1 FOR UPDATE`, id).Scan(&bal); err != nil {
			return nil, fmt.Errorf("travar saldo de %s: %w", id, err)
		}
		out[id] = bal
	}
	return out, nil
}

// insertTransferEntry grava um lado da transferência. Sem ON CONFLICT: com
// os saldos travados a chave não pode existir, e se existir é erro.
func insertTransferEntry(ctx context.Context, tx pgx.Tx, owner, peer string, kind EntryKind, cents int, key, message string) error {
	_, err := tx.Exec(ctx, `
		INSERT INTO creditos_lancamentos (user_id, tipo, valor_centavos, chave, contraparte_id, mensagem)
		VALUES ($1, $2, $3, $4, $5, $6)`, owner, string(kind), cents, key, peer, message)
	if err != nil {
		return fmt.Errorf("lançamento %s: %w", key, err)
	}
	return nil
}

// entryByKey: o lançamento com a chave, com a contraparte como o extrato a
// mostra (pgx.ErrNoRows se não existe).
func entryByKey(ctx context.Context, tx pgx.Tx, key string) (Entry, error) {
	e, err := scanEntry(tx.QueryRow(ctx, `SELECT `+entryCols+entryFrom+` WHERE l.chave = $1`, key))
	if err != nil {
		return Entry{}, err
	}
	return e, nil
}
