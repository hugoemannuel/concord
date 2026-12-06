package creditos

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Wallet: os pontos da pessoa (o mesmo saldo dos créditos, em centavos: 1
// ponto = 100) para os módulos que gastam e pagam pontos (os palpites,
// palpite.Wallet; ADR 0086). O tipo chega como texto (o nome do
// EntryKind) para o palpite não depender deste pacote. Cada método entra na transação de quem chama:
// a mudança do palpite e o lançamento confirmam ou desfazem juntos. A chave
// guardada é <tipo>:<ref>, que nunca colide com as das recargas. Só os
// tipos dos palpites e o ajuste passam: nada que pareça recarga, presente
// ou transferência entra por aqui.
type Wallet struct {
	db *pgxpool.Pool
}

func NewWallet(db *pgxpool.Pool) *Wallet { return &Wallet{db: db} }

// ErrWalletKind: tipo de lançamento que a carteira não aceita.
var ErrWalletKind = errors.New("tipo de lançamento não aceito pela carteira")

// walletCredits: o que entra no saldo pela carteira.
var walletCredits = map[EntryKind]bool{
	KindPalpitePayout: true, KindPalpiteRefund: true, KindPalpiteExcess: true, KindAdjust: true,
}

// querier: a transação de quem chama ou o pool.
type querier interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

// Balance: o saldo da pessoa em centavos (0 sem lançamento). tx nil lê fora
// de transação.
func (w *Wallet) Balance(ctx context.Context, tx pgx.Tx, userID string) (int64, error) {
	var q querier = w.db
	if tx != nil {
		q = tx
	}
	var bal int64
	err := q.QueryRow(ctx, `SELECT COALESCE((SELECT saldo_centavos FROM creditos_saldos WHERE user_id = $1), 0)`, userID).Scan(&bal)
	return bal, err
}

// Debit tira cents do saldo (o que vai para um palpite): trava a linha do
// saldo até o fim da transação, confere que cobre (saldo negativo depois de
// um estorno não cobre nada) e grava o lançamento. ok=false: não cobre, e
// nada muda (bal é o saldo atual). Chave repetida é erro: a transação de
// quem chama tem que desfazer.
func (w *Wallet) Debit(ctx context.Context, tx pgx.Tx, userID string, cents int64, kind, ref, description string) (int64, bool, error) {
	if EntryKind(kind) != KindPalpiteStake {
		return 0, false, fmt.Errorf("%w: débito %s", ErrWalletKind, kind)
	}
	if cents <= 0 {
		return 0, false, ErrInvalidAmount
	}
	if _, err := tx.Exec(ctx, `INSERT INTO creditos_saldos (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, userID); err != nil {
		return 0, false, fmt.Errorf("saldo de %s: %w", userID, err)
	}
	var bal int64
	if err := tx.QueryRow(ctx, `SELECT saldo_centavos FROM creditos_saldos WHERE user_id = $1 FOR UPDATE`, userID).Scan(&bal); err != nil {
		return 0, false, fmt.Errorf("travar saldo de %s: %w", userID, err)
	}
	if bal < cents {
		return bal, false, nil
	}
	key := kind + ":" + ref
	if _, err := tx.Exec(ctx, `
		INSERT INTO creditos_lancamentos (user_id, tipo, valor_centavos, chave, descricao)
		VALUES ($1, $2, $3, $4, $5)`, userID, kind, -cents, key, description); err != nil {
		return 0, false, fmt.Errorf("lançamento %s: %w", key, err)
	}
	bal, err := addBalance(ctx, tx, &userID, -cents)
	return bal, err == nil, err
}

// Credit soma cents no saldo (prêmio, devolução, sobra, ajuste). A chave
// repetida não entra de novo (inserted=false) e devolve o saldo atual.
// Conta que não existe mais: o lançamento entra sem dono e sem saldo.
func (w *Wallet) Credit(ctx context.Context, tx pgx.Tx, userID string, cents int64, kind, ref, description string) (int64, bool, error) {
	if !walletCredits[EntryKind(kind)] {
		return 0, false, fmt.Errorf("%w: crédito %s", ErrWalletKind, kind)
	}
	if cents <= 0 {
		return 0, false, ErrInvalidAmount
	}
	key := kind + ":" + ref
	var owner *string
	err := tx.QueryRow(ctx, `
		INSERT INTO creditos_lancamentos (user_id, tipo, valor_centavos, chave, descricao)
		VALUES ((SELECT id FROM users WHERE id = $1), $2, $3, $4, $5)
		ON CONFLICT (chave) DO NOTHING RETURNING user_id::text`, userID, kind, cents, key, description).Scan(&owner)
	if errors.Is(err, pgx.ErrNoRows) {
		return w.replayed(ctx, tx, userID, key, cents)
	}
	if err != nil {
		return 0, false, fmt.Errorf("lançamento %s: %w", key, err)
	}
	bal, err := addBalance(ctx, tx, owner, cents)
	return bal, err == nil, err
}

// replayed: a chave do crédito já existe. Com o mesmo valor, devolve o
// saldo atual sem lançar de novo; com outro, ErrKeyReused.
func (w *Wallet) replayed(ctx context.Context, tx pgx.Tx, userID, key string, cents int64) (int64, bool, error) {
	var prev int64
	if err := tx.QueryRow(ctx, `SELECT valor_centavos FROM creditos_lancamentos WHERE chave = $1`, key).Scan(&prev); err != nil {
		return 0, false, fmt.Errorf("lançamento %s: %w", key, err)
	}
	if prev != cents {
		return 0, false, fmt.Errorf("%w: %s", ErrKeyReused, key)
	}
	bal, err := w.Balance(ctx, tx, userID)
	return bal, false, err
}
