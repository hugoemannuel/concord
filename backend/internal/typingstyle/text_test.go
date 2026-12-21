package typingstyle

import (
	"errors"
	"strings"
	"testing"
)

func TestCleanTextAceita(t *testing.T) {
	cases := map[string]string{
		"":                          "",
		"   ":                       "",
		"  tô chegando  ":           "tô chegando",
		"com   espaços   demais":    "com espaços demais",
		"calma... já vai":           "calma... já vai",
		"pesa 3.5 kg, acredita?":    "pesa 3.5 kg, acredita?",
		"são 10:30, já vai":         "são 10:30, já vai",
		"fazendo café ☕ e textão 🚀": "fazendo café ☕ e textão 🚀",
		"\U0001F468\U0000200D\U0001F469\U0000200D\U0001F467 em casa": "\U0001F468\U0000200D\U0001F469\U0000200D\U0001F467 em casa",
		"e\U00000301 pra ja\U00000301":                               "e\U00000301 pra ja\U00000301",
		"يكتب الآن":                                                  "يكتب الآن",
		strings.Repeat("ã", MaxTextLength):                           strings.Repeat("ã", MaxTextLength),
	}
	for raw, want := range cases {
		got, err := CleanText(raw)
		if err != nil || got != want {
			t.Errorf("CleanText(%q) = %q, %v; quer %q", raw, got, err, want)
		}
	}
}

func TestCleanTextRecusa(t *testing.T) {
	cases := []struct {
		name, raw string
		want      error
	}{
		{"longo demais", strings.Repeat("a", MaxTextLength+1), ErrTextTooLong},
		{"quebra de linha", "oi\ntudo bem", ErrTextChars},
		{"tab", "oi\ttudo", ErrTextChars},
		{"separador de linha", "oi\U00002028tudo", ErrTextChars},
		{"zero-width", "o\U0000200Bi", ErrTextChars},
		{"inverte o texto (RLO)", "oi \U0000202Eodnatigid", ErrTextChars},
		{"isolamento (PDI)", "oi\U00002069", ErrTextChars},
		{"hangul em branco", "\U00003164", ErrTextChars},
		{"seletor de variação invisível", "o\U0000FE01i", ErrTextChars},
		{"seletor suplementar", "o\U000E0101i", ErrTextChars},
		{"letra empilhada (zalgo)", "o\U00000301\U00000302\U00000303i", ErrTextChars},
		{"acento sem letra (cobre o nome)", "\U00000336oi", ErrTextChars},
		{"link com protocolo", "vem http://x", ErrTextLink},
		{"link sem protocolo", "entra em golpe.com agora", ErrTextLink},
		{"link com www", "www golpe www.golpe", ErrTextLink},
		{"convite", "discord.gg/abc", ErrTextLink},
		{"ip", "em 10.0.0.1", ErrTextLink},
		{"ponto de largura cheia", "golpe．com", ErrTextLink},
		{"menção", "chama o @joao", ErrTextFormat},
		{"@everyone", "@everyone", ErrTextFormat},
		{"menção crua", "<user:1>", ErrTextFormat},
		{"canal", "vem no #geral", ErrTextFormat},
		{"negrito", "**oi**", ErrTextFormat},
		{"itálico", "_oi_", ErrTextFormat},
		{"código", "`oi`", ErrTextFormat},
		{"spoiler", "||oi||", ErrTextFormat},
		{"riscado", "~~oi~~", ErrTextFormat},
		{"link de markdown", "[oi](x)", ErrTextFormat},
		{"emoji de servidor", "olha :pepe_feliz:", ErrTextFormat},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got, err := CleanText(tc.raw); !errors.Is(err, tc.want) {
				t.Fatalf("CleanText(%q) = %q, %v; quer %v", tc.raw, got, err, tc.want)
			}
		})
	}
}
