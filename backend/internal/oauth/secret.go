package oauth

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
)

const (
	codePrefix    = "oc_"
	refreshPrefix = "or_"
	clientPrefix  = "salinha_"
)

// newSecret: 32 bytes aleatórios com o prefixo, e o hash que vai para o banco.
// O rand.Read do Go não devolve erro: sem sorteio, o processo para.
func newSecret(prefix string) (secret string, hash []byte) {
	raw := make([]byte, 32)
	_, _ = rand.Read(raw)
	secret = prefix + base64.RawURLEncoding.EncodeToString(raw)
	return secret, hashSecret(secret)
}

func hashSecret(secret string) []byte {
	sum := sha256.Sum256([]byte(secret))
	return sum[:]
}
