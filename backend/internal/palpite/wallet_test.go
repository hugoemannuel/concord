package palpite

import "testing"

// wholePoints: o campo points dos apps antigos é o saldo em pontos inteiros
// para baixo (a fração da cripto parcial some; o negativo arredonda para
// baixo, nunca mostra mais do que a pessoa tem).
func TestWholePoints(t *testing.T) {
	cases := map[int64]int64{0: 0, 100: 1, 11258: 112, 99: 0, -1: -1, -100: -1, -150: -2, -1000: -10}
	for cents, want := range cases {
		if got := wholePoints(cents); got != want {
			t.Errorf("wholePoints(%d) = %d, quer %d", cents, got, want)
		}
	}
}

// checkStake: pelo menos MinStake a cada vez; o que não cabe em centavos é
// mais do que qualquer saldo.
func TestCheckStake(t *testing.T) {
	if checkStake(MinStake-1) != ErrStakeLimit || checkStake(0) != ErrStakeLimit || checkStake(-5) != ErrStakeLimit {
		t.Fatal("abaixo do mínimo")
	}
	if checkStake(MinStake) != nil || checkStake(1_000_000_000_000) != nil {
		t.Fatal("válido recusado")
	}
	if checkStake(maxPoints+1) != ErrInsufficientPoints {
		t.Fatal("estouro")
	}
}
