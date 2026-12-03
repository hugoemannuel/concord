package creditos

import (
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"
)

// TransferMinCents: o mínimo de uma transferência (R$ 1), para não virar
// lançamento de centavo em massa. MessageMaxRunes: a mensagem opcional.
const (
	TransferMinCents = 100
	MessageMaxRunes  = 80
)

// ValidTransferAmount: de R$ 1 para cima (o teto é o saldo, conferido com
// ele travado).
func ValidTransferAmount(cents int) bool {
	return cents >= TransferMinCents
}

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

// keyPattern: a chave gerada pelo app (um UUID serve), sem ":" para não se
// misturar com as partes da chave do razão.
var keyPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{8,64}$`)

func ValidTransferKey(key string) bool {
	return keyPattern.MatchString(key)
}

// transferKeys: as chaves dos dois lançamentos no razão. Valem por
// remetente e nunca colidem com as de recarga (recarga:...) e gasto
// (gasto:...).
func transferKeys(from, key string) (out, in string) {
	base := "transferencia:" + from + ":" + key
	return base + ":out", base + ":in"
}
