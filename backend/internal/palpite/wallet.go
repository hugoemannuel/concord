package palpite

import (
	"context"
	"math"

	"github.com/jackc/pgx/v5"
)

// Os pontos dos palpites são os pontos comprados (R$ 1 = 1 ponto): o saldo
// mora no razão único do módulo de créditos, em centavos (ADR 0086). O
// palpite não conhece pagamento nenhum: só esta carteira, ligada no cmd
// (creditos.Wallet). Cada movimento entra na transação do palpite.

// CentsPerPoint: 1 ponto = 100 centavos no razão.
const CentsPerPoint = 100

// Os tipos dos lançamentos dos palpites no razão (creditos_lancamentos.tipo)
// e o ajuste dos pontos iniciais.
const (
	ledgerStake  = "palpite_aposta"
	ledgerPayout = "palpite_premio"
	ledgerRefund = "palpite_devolucao"
	ledgerExcess = "palpite_excedente"
	ledgerAdjust = "ajuste"
)

// Wallet: o saldo de pontos da pessoa, em centavos. Debit e Credit entram na
// transação de quem chama (tx), e a chave guardada é <tipo>:<ref> (única no
// razão). Debit: ok=false quando o saldo não cobre (negativo não cobre
// nada) e nada muda; chave repetida é erro. Credit: chave repetida não
// lança de novo (inserted=false). Balance aceita tx nil (fora de
// transação).
type Wallet interface {
	Balance(ctx context.Context, tx pgx.Tx, userID string) (int64, error)
	Debit(ctx context.Context, tx pgx.Tx, userID string, cents int64, kind, ref, description string) (balance int64, ok bool, err error)
	Credit(ctx context.Context, tx pgx.Tx, userID string, cents int64, kind, ref, description string) (balance int64, inserted bool, err error)
}

// maxPoints: o maior palpite que ainda cabe em centavos sem estourar.
const maxPoints = math.MaxInt64 / CentsPerPoint

// toCents: pontos em centavos (points já conferido contra maxPoints).
func toCents(points int) int64 { return int64(points) * CentsPerPoint }

// wholePoints: o saldo em pontos inteiros, arredondado para baixo (o campo
// points dos apps antigos; -0,5 vira -1).
func wholePoints(cents int64) int64 {
	p := cents / CentsPerPoint
	if cents%CentsPerPoint < 0 {
		p--
	}
	return p
}
