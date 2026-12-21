package server

import (
	"crypto/rand"
	"errors"
	"math/big"
	"strings"
)

// Código de convite do servidor: 8 caracteres, sem os que se confundem ao
// digitar (0/O, 1/I/L).
const (
	inviteCodeLength   = 8
	inviteCodeAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
	// timedInviteCodeLength: o convite com validade é mais comprido que o
	// permanente, então um nunca sai igual ao outro.
	timedInviteCodeLength = 10
	// inviteCodeAttempts: sorteios antes de desistir (repetir é raríssimo).
	inviteCodeAttempts = 3
)

var errNoFreeCode = errors.New("could not generate a unique invite code")

func newInviteCode() string { return randomInviteCode(inviteCodeLength) }

// NewTimedInviteCode: o código de um convite com validade.
func NewTimedInviteCode() string { return randomInviteCode(timedInviteCodeLength) }

func randomInviteCode(length int) string {
	max := big.NewInt(int64(len(inviteCodeAlphabet)))
	code := make([]byte, length)
	for i := range code {
		n, err := rand.Int(rand.Reader, max)
		if err != nil {
			panic(err) // sem fonte de aleatoriedade não há o que fazer
		}
		code[i] = inviteCodeAlphabet[n.Int64()]
	}
	return string(code)
}

// normalizeInviteCode aceita o código como as pessoas digitam: minúsculas,
// espaços e hífens.
func normalizeInviteCode(input string) string {
	return strings.Map(func(r rune) rune {
		if r == ' ' || r == '-' {
			return -1
		}
		return r
	}, strings.ToUpper(strings.TrimSpace(input)))
}
