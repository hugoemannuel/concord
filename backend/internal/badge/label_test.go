package badge

import "testing"

func TestTierLabel(t *testing.T) {
	tests := []struct {
		category string
		tier     int
		want     string
	}{
		{"criador", 1, "Fundador: Fundador"},
		{"criador", 9, "Fundador"},
		{"nao-existe", 1, "nao-existe"},
	}
	for _, tt := range tests {
		if got := TierLabel(tt.category, tt.tier); got != tt.want {
			t.Errorf("TierLabel(%q, %d) = %q, quer %q", tt.category, tt.tier, got, tt.want)
		}
	}
}
