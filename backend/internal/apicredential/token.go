package apicredential

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"strings"

	"gin-quickstart/backend/internal/platform/authctx"
)

// tokenBytes aleatórios depois do prefixo (43 letras em base64url).
const tokenBytes = 32

var prefixes = map[authctx.Kind]string{
	authctx.Bot:      "sb_",
	authctx.Personal: "sp_",
	authctx.OAuth:    "so_",
}

// newToken gera o token (mostrado uma vez) e o hash que vai para o banco.
func newToken(kind authctx.Kind) (token string, hash []byte, err error) {
	prefix, ok := prefixes[kind]
	if !ok {
		return "", nil, ErrInvalidKind
	}
	raw := make([]byte, tokenBytes)
	if _, err := rand.Read(raw); err != nil {
		return "", nil, err
	}
	token = prefix + base64.RawURLEncoding.EncodeToString(raw)
	return token, hashToken(token), nil
}

func hashToken(token string) []byte {
	sum := sha256.Sum256([]byte(token))
	return sum[:]
}

// KindOf diz de que tipo é o token pelo prefixo; false = não é da API (é o JWT do app).
func KindOf(token string) (authctx.Kind, bool) {
	for kind, prefix := range prefixes {
		if strings.HasPrefix(token, prefix) {
			return kind, true
		}
	}
	return "", false
}

// wellFormed evita ir ao banco com lixo.
func wellFormed(token string) bool {
	_, rest, _ := strings.Cut(token, "_")
	raw, err := base64.RawURLEncoding.DecodeString(rest)
	return err == nil && len(raw) == tokenBytes
}
