package oauth

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"regexp"
)

// PKCE (RFC 7636), só com S256.
var (
	challengeFormat = regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)
	verifierFormat  = regexp.MustCompile(`^[A-Za-z0-9._~-]{43,128}$`)
)

func validChallenge(challenge string) bool { return challengeFormat.MatchString(challenge) }

func verifyPKCE(challenge, verifier string) bool {
	if !verifierFormat.MatchString(verifier) {
		return false
	}
	sum := sha256.Sum256([]byte(verifier))
	got := base64.RawURLEncoding.EncodeToString(sum[:])
	return subtle.ConstantTimeCompare([]byte(got), []byte(challenge)) == 1
}
