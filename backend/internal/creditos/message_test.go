package creditos

import (
	"strings"
	"testing"
)

// A mensagem perde espaços das pontas e caracteres de controle; até 80
// caracteres (não bytes).
func TestCleanMessage(t *testing.T) {
	cases := []struct {
		raw, want string
		ok        bool
	}{
		{"", "", true},
		{"  valeu pela pizza  ", "valeu pela pizza", true},
		{"linha\nnova\t\x00", "linha nova", true},
		{strings.Repeat("é", 80), strings.Repeat("é", 80), true},
		{strings.Repeat("a", 81), "", false},
	}
	for _, c := range cases {
		got, ok := CleanMessage(c.raw)
		if got != c.want || ok != c.ok {
			t.Errorf("CleanMessage(%q) = %q, %v", c.raw, got, ok)
		}
	}
}
