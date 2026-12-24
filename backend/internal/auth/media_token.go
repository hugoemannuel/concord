package auth

import (
	"context"
	"errors"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// MediaTokenTTL é a validade do token que vai na URL de <img>/<video>/<audio>
// (que não mandam Bearer). Ele só abre arquivos de mídia: o AuthMiddleware e
// o WebSocket recusam qualquer tipo que não seja "access".
const MediaTokenTTL = time.Hour

var ErrNotMediaToken = errors.New("token is not a media token")

func (s *Service) GenerateMediaToken(userID string) (string, time.Time, error) {
	return s.mediaToken(userID, "")
}

// GenerateAPIMediaToken: o token de mídia pedido com uma credencial de API. Vale
// enquanto ela valer (conferida a cada arquivo, em VerifyMediaToken).
func (s *Service) GenerateAPIMediaToken(userID, credentialID string) (string, time.Time, error) {
	return s.mediaToken(userID, credentialID)
}

func (s *Service) mediaToken(userID, credentialID string) (string, time.Time, error) {
	now := time.Now()
	expiresAt := now.Add(MediaTokenTTL)
	claims := Claims{
		UserID: userID,
		Type:   "media",
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   credentialID,
			ExpiresAt: jwt.NewNumericDate(expiresAt),
			IssuedAt:  jwt.NewNumericDate(now),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	signed, err := token.SignedString(s.secret)
	if err != nil {
		return "", time.Time{}, err
	}
	return signed, expiresAt, nil
}

func (s *Service) VerifyMediaToken(token string) (string, error) {
	claims, err := s.ValidateToken(token)
	if err != nil {
		return "", err
	}
	if claims.Type != "media" {
		return "", ErrNotMediaToken
	}
	if claims.Subject != "" && !s.credentialAlive(claims.Subject) {
		return "", ErrNotMediaToken
	}
	return claims.UserID, nil
}

// SetCredentialCheck liga a conferência das credenciais de API (no boot).
func (s *Service) SetCredentialCheck(alive func(ctx context.Context, id string) (bool, error)) {
	s.apiAlive = alive
}

// credentialAlive: sem conseguir conferir, não vale.
func (s *Service) credentialAlive(id string) bool {
	if s.apiAlive == nil {
		return false
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	alive, err := s.apiAlive(ctx, id)
	return err == nil && alive
}
