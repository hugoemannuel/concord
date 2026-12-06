package creditos

import "testing"

// Pontos se compram inteiros (R$ 1 = 1 ponto, ADR 0086): de R$ 5 a
// R$ 1.000, sem centavos.
func TestValidAmount(t *testing.T) {
	casos := map[int]bool{499: false, 500: true, 2500: true, 100000: true, 100001: false, 0: false, -500: false,
		550: false, 2501: false, 99999: false, 1200: true}
	for cents, want := range casos {
		if got := ValidAmount(cents); got != want {
			t.Errorf("ValidAmount(%d) = %v, quer %v", cents, got, want)
		}
	}
}

func TestCanMove(t *testing.T) {
	casos := []struct {
		from, to Status
		want     bool
	}{
		{StatusPending, StatusPaid, true},
		{StatusPending, StatusExpired, true},
		{StatusPending, StatusFailed, true},
		{StatusExpired, StatusPaid, true},
		{StatusFailed, StatusPaid, true},
		{StatusPaid, StatusRefunded, true},
		{StatusPaid, StatusDisputed, true},
		{StatusDisputed, StatusPaid, true},
		{StatusDisputed, StatusRefunded, true},
		{StatusRefunded, StatusPaid, true},
		{StatusRefunded, StatusDisputed, false},
		{StatusExpired, StatusFailed, false},
		{StatusPaid, StatusPending, false},
		{StatusPaid, StatusPaid, false},
		{StatusPending, StatusPending, false},
		{StatusPending, StatusRefunded, false},
		{StatusFailed, StatusExpired, false},
	}
	for _, c := range casos {
		if got := CanMove(c.from, c.to); got != c.want {
			t.Errorf("CanMove(%s, %s) = %v, quer %v", c.from, c.to, got, c.want)
		}
	}
}
