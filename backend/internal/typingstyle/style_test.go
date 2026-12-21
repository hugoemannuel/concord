package typingstyle

import (
	"errors"
	"testing"
)

func TestCatalogoSemRepeticaoEDentroDoLimite(t *testing.T) {
	if n := len(Animations()); n < 8 || n > 10 {
		t.Errorf("animações = %d, quer 8 a 10", n)
	}
	// A padrão ("está digitando") é a décima segunda.
	if n := len(Phrases()) + 1; n < 10 || n > 12 {
		t.Errorf("frases = %d, quer 10 a 12", n)
	}
	seen := map[string]bool{}
	for _, id := range Animations() {
		if id == "" || seen[id] {
			t.Errorf("animação repetida ou vazia: %q", id)
		}
		seen[id] = true
	}
	if !seen[DefaultAnimation] {
		t.Error("a animação padrão precisa estar no catálogo")
	}
	seen = map[string]bool{}
	for _, p := range Phrases() {
		if p.ID == "" || seen[p.ID] {
			t.Errorf("frase repetida ou vazia: %+v", p)
		}
		seen[p.ID] = true
		if clean, err := CleanText(p.Text); err != nil || clean != p.Text {
			t.Errorf("frase pronta %q não passa na regra do texto livre: %v", p.Text, err)
		}
	}
}

func TestNormalize(t *testing.T) {
	preset := Phrases()[0]
	cases := []struct {
		name string
		in   Style
		want Style
		err  error
	}{
		{"vazio volta ao padrão", Style{}, Style{Animation: DefaultAnimation}, nil},
		{"animação do catálogo", Style{Animation: "foguete"}, Style{Animation: "foguete"}, nil},
		{"animação que não existe", Style{Animation: "../x"}, Style{}, ErrUnknownAnimation},
		{"frase pronta", Style{Animation: "onda", PhraseID: preset.ID}, Style{Animation: "onda", PhraseID: preset.ID}, nil},
		{"frase que não existe", Style{PhraseID: "nada"}, Style{}, ErrUnknownPhrase},
		{"texto livre ganha da pronta", Style{PhraseID: preset.ID, Text: " oi  gente "}, Style{Animation: DefaultAnimation, Text: "oi gente"}, nil},
		{"texto só com espaço usa a pronta", Style{PhraseID: preset.ID, Text: "  "}, Style{Animation: DefaultAnimation, PhraseID: preset.ID}, nil},
		{"texto ruim", Style{Text: "@todos"}, Style{}, ErrTextFormat},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := Normalize(tc.in)
			if !errors.Is(err, tc.err) || got != tc.want {
				t.Fatalf("Normalize(%+v) = %+v, %v; quer %+v, %v", tc.in, got, err, tc.want, tc.err)
			}
		})
	}
}

func TestPhrase(t *testing.T) {
	preset := Phrases()[0]
	cases := []struct {
		name string
		in   Style
		want string
	}{
		{"padrão", Style{Animation: "onda"}, ""},
		{"pronta", Style{PhraseID: preset.ID}, preset.Text},
		{"livre", Style{Text: "oi"}, "oi"},
		{"pronta que saiu do catálogo", Style{PhraseID: "antiga"}, ""},
	}
	for _, tc := range cases {
		if got := tc.in.Phrase(); got != tc.want {
			t.Errorf("%s: %q, quer %q", tc.name, got, tc.want)
		}
	}
}
