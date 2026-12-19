package auth

import (
	"context"
	"fmt"
)

// ProvisionalPassword: a senha que a conta recebe quando o time reseta pelo
// painel (/admin, ADR 0109). É fixa e conhecida, a pedido do dono: serve para
// a pessoa entrar e trocar em seguida (Configurações → Minha conta), não para
// ficar.
const ProvisionalPassword = "salinha@2026"

// passwordSetter: quem grava o hash da senha (user.Service).
type passwordSetter interface {
	SetPassword(ctx context.Context, id, hash string) error
}

// Passwords troca a senha de uma conta e derruba as sessões dela
// (sessionRevoker: o Service).
type Passwords struct {
	users    passwordSetter
	sessions sessionRevoker
	hash     func(password []byte) ([]byte, error)
}

func NewPasswords(users passwordSetter, sessions sessionRevoker) *Passwords {
	return &Passwords{users: users, sessions: sessions, hash: defaultHashPassword}
}

// Replace grava o hash novo e encerra todas as sessões da conta, inclusive a
// de quem pediu: quem estava dentro com a senha antiga sai.
func (p *Passwords) Replace(ctx context.Context, userID, hash string) error {
	if err := p.users.SetPassword(ctx, userID, hash); err != nil {
		return fmt.Errorf("gravar a senha: %w", err)
	}
	return p.sessions.RevokeAllSessions(ctx, userID)
}

// ResetPassword põe a senha provisória na conta (o reset do painel).
func (p *Passwords) ResetPassword(ctx context.Context, userID string) error {
	hashed, err := p.hash([]byte(ProvisionalPassword))
	if err != nil {
		return fmt.Errorf("hash da senha provisória: %w", err)
	}
	return p.Replace(ctx, userID, string(hashed))
}
