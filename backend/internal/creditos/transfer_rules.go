package creditos

import "regexp"

// ValidTransferAmount: pontos inteiros, de 1 ponto para cima (o teto é o
// saldo, conferido com ele travado).
func ValidTransferAmount(cents int) bool {
	return cents >= TransferMinCents && cents%centsPerReal == 0
}

// keyPattern: a chave gerada pelo app (um UUID serve), sem ":" para não se
// misturar com as partes da chave do razão.
var keyPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{8,64}$`)

func ValidTransferKey(key string) bool {
	return keyPattern.MatchString(key)
}

// transferKeys: as chaves dos dois lançamentos no razão. Valem por
// remetente e nunca colidem com as de recarga (recarga:...), gasto
// (gasto:...) e palpites (palpite_...).
func transferKeys(from, key string) (out, in string) {
	base := "transferencia:" + from + ":" + key
	return base + ":out", base + ":in"
}
