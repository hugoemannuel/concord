package natal

// Rand é o sorteio das levas (*rand.Rand de math/rand/v2 implementa; os
// testes usam uma sequência fixa). Só é usado sob o lock dos pendentes.
type Rand interface {
	IntN(n int) int
}

const (
	// santaPerMil: 1,5% das levas são do Papai Noel dourado.
	santaPerMil = 15
	// rarePercent: chance de cada presente de uma leva comum ser raro.
	rarePercent = 8
	maxGifts    = 3
)

// draw sorteia uma leva: a do Papai Noel dourado (um presente dourado) ou de
// 1 a maxGifts presentes, cada um raro com rarePercent.
func draw(r Rand, newID func() string) Leva {
	if r.IntN(1000) < santaPerMil {
		return Leva{Gifts: []Gift{{ID: newID(), Kind: KindDourado}}, Santa: true}
	}
	gifts := make([]Gift, r.IntN(maxGifts)+1)
	for i := range gifts {
		kind := KindComum
		if r.IntN(100) < rarePercent {
			kind = KindRaro
		}
		gifts[i] = Gift{ID: newID(), Kind: kind}
	}
	return Leva{Gifts: gifts}
}
