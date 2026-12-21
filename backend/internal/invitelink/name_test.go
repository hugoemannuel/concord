package invitelink

import (
	"errors"
	"testing"
)

func TestCleanName(t *testing.T) {
	casos := map[string]struct {
		raw, quer string
		err       error
	}{
		"simples":              {"turma", "turma", nil},
		"com hífen":            {"turma-da-bia", "turma-da-bia", nil},
		"maiúsculas e espaços": {"  Turma-Da-Bia ", "turma-da-bia", nil},
		"só números":           {"2026", "2026", nil},
		"no limite":            {"abcdefghijklmnopqrstuvwxy", "abcdefghijklmnopqrstuvwxy", nil},
		"formato de código":    {"abcd1234", "abcd1234", nil},
		"reservada no meio":    {"salinha-do-joao", "salinha-do-joao", nil},
		"vazio":                {"", "", ErrInvalidName},
		"curto":                {"ab", "", ErrInvalidName},
		"poucas letras":        {"a-b", "", ErrInvalidName},
		"longo":                {"abcdefghijklmnopqrstuvwxyz", "", ErrInvalidName},
		"hífen no começo":      {"-turma", "", ErrInvalidName},
		"hífen no fim":         {"turma-", "", ErrInvalidName},
		"hífen dobrado":        {"turma--bia", "", ErrInvalidName},
		"acento":               {"família", "", ErrInvalidName},
		"cirílico parecido":    {"turmа", "", ErrInvalidName},
		"espaço no meio":       {"turma bia", "", ErrInvalidName},
		"barra":                {"turma/bia", "", ErrInvalidName},
		"quebra de linha":      {"turma\nbia", "", ErrInvalidName},
		"reservada":            {"salinha", "", ErrReservedName},
		"reservada com hífen":  {"a-d-m-i-n", "", ErrReservedName},
		"reservadas emendadas": {"suporte-salinha", "", ErrReservedName},
		"reservadas sem hífen": {"salinhaoficial", "", ErrReservedName},
	}
	for nome, c := range casos {
		t.Run(nome, func(t *testing.T) {
			got, err := CleanName(c.raw)
			if got != c.quer || !errors.Is(err, c.err) {
				t.Errorf("CleanName(%q) = %q, %v; quer %q, %v", c.raw, got, err, c.quer, c.err)
			}
		})
	}
}

func TestCodeOfTemOFormatoDoCodigo(t *testing.T) {
	for name, want := range map[string]string{"turma-da-bia": "TURMADABIA", "turmadabia": "TURMADABIA", "abcd1234": "ABCD1234"} {
		if got := CodeOf(name); got != want {
			t.Errorf("CodeOf(%q) = %q, quer %q", name, got, want)
		}
	}
}

func TestLooksLikeOldCode(t *testing.T) {
	for code, want := range map[string]bool{
		"VAGKG4SR": true, "K7P2QX9M": true, "2ABCDEFG": true,
		"GAMERS23": false, "CAVERNAS": false, "23456789": false, // nomes de gente
		"K7P2QX9": false, "K7P2QX9MA": false, // outro tamanho
		"K7P0QX9M": false, "K7PLQX9M": false, // letras que o sorteio não usa
	} {
		if got := looksLikeOldCode(code); got != want {
			t.Errorf("looksLikeOldCode(%q) = %v, quer %v", code, got, want)
		}
	}
}
