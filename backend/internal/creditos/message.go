package creditos

import (
	"strings"
	"unicode"
	"unicode/utf8"
)

// TransferMinCents: o mínimo da antiga transferência entre amigos; só vai
// no GET /creditos para os apps instalados (a rota recusa sempre, ADR
// 0086). MessageMaxRunes: a mensagem opcional do presente.
const (
	TransferMinCents = 100
	MessageMaxRunes  = 80
)

// CleanMessage: a mensagem sem caracteres de controle (quebra de linha e
// tab viram espaço) e sem espaços nas pontas. ok=false acima de 80
// caracteres.
func CleanMessage(raw string) (string, bool) {
	clean := strings.Map(func(r rune) rune {
		switch {
		case r == '\n' || r == '\r' || r == '\t':
			return ' '
		case unicode.IsControl(r):
			return -1
		}
		return r
	}, raw)
	clean = strings.TrimSpace(clean)
	if utf8.RuneCountInString(clean) > MessageMaxRunes {
		return "", false
	}
	return clean, true
}
