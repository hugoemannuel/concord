package creditos

import (
	"math/big"
	"strings"
)

// Pagamento em cripto que chegou a menos (a carteira descontou a taxa de
// rede, por exemplo): entra o proporcional ao que chegou, a recarga fica
// paga com o motivo "partial" e o crédito usa a chave de sempre
// (recarga:<id>). Se o pagamento completar depois, entra só a diferença,
// com a chave recarga_complemento:<id>. Estorno tira o que entrou, não o
// valor cheio. Regra de 2026-12-05 (docs/HOSPEDAGEM.md, Créditos).

// complementKey: a chave da diferença que entra quando o pagamento parcial
// completa depois.
func complementKey(t TopUp) string { return "recarga_complemento:" + t.ID }

// ProportionalCents: floor(amountCents × received ÷ expected), nunca acima
// de amountCents. Os dois valores vêm em texto decimal ("10.74004665"); a
// conta é em racionais exatos, sem float. Valor ausente, zero, negativo ou
// ilegível dá 0 (nada entra).
func ProportionalCents(amountCents int, expected, received string) int {
	exp, ok := positiveDecimal(expected)
	if !ok {
		return 0
	}
	got, ok := positiveDecimal(received)
	if !ok {
		return 0
	}
	r := new(big.Rat).Mul(big.NewRat(int64(amountCents), 1), got)
	r.Quo(r, exp)
	n := new(big.Int).Quo(r.Num(), r.Denom())
	if !n.IsInt64() || n.Int64() >= int64(amountCents) {
		return amountCents
	}
	return int(n.Int64())
}

// positiveDecimal: só dígitos com parte decimal opcional ("7", "10.5"),
// maior que zero. Fração, expoente e sinal ficam de fora.
func positiveDecimal(s string) (*big.Rat, bool) {
	whole, frac, dot := strings.Cut(s, ".")
	if !digits(whole) || (dot && !digits(frac)) {
		return nil, false
	}
	r, ok := new(big.Rat).SetString(s)
	return r, ok && r.Sign() > 0
}

func digits(s string) bool {
	if s == "" {
		return false
	}
	for _, c := range s {
		if c < '0' || c > '9' {
			return false
		}
	}
	return true
}

// chargeCredit: quanto a cobrança credita. Paga: o valor; parcial: o
// proporcional ao que chegou (0 = nada entra e a recarga fica falha).
func chargeCredit(t TopUp, st ChargeState) int {
	if st.Reason == ReasonPartial {
		return ProportionalCents(t.AmountCents, st.PayExpected, st.PayReceived)
	}
	if st.Status == StatusPaid {
		return t.AmountCents
	}
	return 0
}

// creditEntries: o crédito da recarga (chave recarga:<id>) e, se ela entrou
// pela metade e agora o pagamento completou, a diferença.
func creditEntries(t TopUp, st ChargeState, credit int) []Entry {
	out := []Entry{creditEntry(t, st.Method, credit)}
	if fullPayment(st) && t.CreditedCents > 0 && t.CreditedCents < t.AmountCents {
		out = append(out, entry(t, creditKind(t), complementKey(t), t.AmountCents-t.CreditedCents, st.Method))
	}
	return out
}

// fullPayment: o provedor diz que o pagamento completou, sem estorno nem
// disputa (só aí entra a diferença de um parcial).
func fullPayment(st ChargeState) bool {
	return st.Status == StatusPaid && st.Reason == "" && len(st.Refunds) == 0 && st.Dispute == nil
}

// creditedTotal: quanto da recarga terá entrado depois da mudança (o que
// já entrou mais o crédito novo). Sem registro (recarga do Stripe, ou de
// antes da regra), vale o valor cheio.
func creditedTotal(t TopUp, added int) int {
	n := t.CreditedCents + added
	if n <= 0 || n > t.AmountCents {
		return t.AmountCents
	}
	return n
}
