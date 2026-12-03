package creditos

import (
	"strings"
	"testing"
)

func TestValidTransferAmount(t *testing.T) {
	for cents, want := range map[int]bool{-100: false, 0: false, 99: false, 100: true, 100000000: true} {
		if got := ValidTransferAmount(cents); got != want {
			t.Errorf("ValidTransferAmount(%d) = %v", cents, got)
		}
	}
}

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

func TestValidTransferKey(t *testing.T) {
	for key, want := range map[string]bool{
		"":                                     false,
		"curta":                                false,
		"3f1c2a9e-8d7b-4c6a-9e1f-0a2b3c4d5e6f": true,
		"abc_DEF-123":                          true,
		"tem:dois:pontos":                      false,
		strings.Repeat("a", 65):                false,
	} {
		if got := ValidTransferKey(key); got != want {
			t.Errorf("ValidTransferKey(%q) = %v", key, got)
		}
	}
}

// As chaves do razão: por remetente, nunca colidem com as de recarga e gasto.
func TestTransferKeys(t *testing.T) {
	out, in := transferKeys("u1", "k1")
	if out != "transferencia:u1:k1:out" || in != "transferencia:u1:k1:in" {
		t.Fatalf("chaves = %q, %q", out, in)
	}
}
