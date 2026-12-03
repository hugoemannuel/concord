package palpite

import (
	"fmt"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"
)

// moves: para onde cada status pode ir. Resolvido e cancelado são finais.
var moves = map[Status][]Status{
	StatusOpen:   {StatusLocked, StatusCancelled},
	StatusLocked: {StatusResolved, StatusCancelled},
}

// CanMove: o palpite pode passar de from para to. Mesmo status é false.
func CanMove(from, to Status) bool {
	return slices.Contains(moves[from], to)
}

// ValidWindow: janela de palpites aceita (1, 3, 5 ou 10 min).
func ValidWindow(seconds int) bool {
	return slices.Contains(Windows, seconds)
}

// ValidOption: "a" ou "b".
func ValidOption(o string) bool {
	return o == OptionA || o == OptionB
}

// ValidText: pergunta de 1 a 80 caracteres, opções de 1 a 30, diferentes
// entre si (sem diferenciar maiúscula e espaço nas pontas), sem caractere
// invisível ou de controle (que deixaria duas opções iguais parecerem
// diferentes ou bagunçaria o texto em cima do vídeo).
func ValidText(question, a, b string) error {
	if err := validField("pergunta", question, MaxQuestion); err != nil {
		return err
	}
	if err := validField("opção 1", a, MaxOption); err != nil {
		return err
	}
	if err := validField("opção 2", b, MaxOption); err != nil {
		return err
	}
	if strings.EqualFold(strings.TrimSpace(a), strings.TrimSpace(b)) {
		return fmt.Errorf("%w: as opções são iguais", ErrInvalid)
	}
	return nil
}

func validField(name, s string, max int) error {
	s = strings.TrimSpace(s)
	switch {
	case s == "":
		return fmt.Errorf("%w: %s vazia", ErrInvalid, name)
	case utf8.RuneCountInString(s) > max:
		return fmt.Errorf("%w: %s passa de %d caracteres", ErrInvalid, name, max)
	case strings.IndexFunc(s, invisible) >= 0:
		return fmt.Errorf("%w: %s com caractere invisível", ErrInvalid, name)
	}
	return nil
}

// invisible: controle (quebra de linha, tab...) e formatação (espaço de
// largura zero, troca de direção do texto).
func invisible(r rune) bool {
	return unicode.IsControl(r) || unicode.Is(unicode.Cf, r)
}
