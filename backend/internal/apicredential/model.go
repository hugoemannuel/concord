// Package apicredential cuida dos tokens da API pública: emitir, guardar só o
// hash, resolver com cache curto, trocar e revogar. Serve aos três tipos: bot
// (sb_), pessoal (sp_) e OAuth (so_). Quem decide o que cada um pode chamar é
// o pacote apiaccess.
package apicredential

import (
	"errors"
	"time"

	"gin-quickstart/backend/internal/platform/authctx"
)

var (
	// ErrInvalid: token desconhecido, vencido, trocado, ou a conta não vale mais.
	ErrInvalid = errors.New("token inválido")
	// ErrNotFound: a pessoa não tem essa credencial.
	ErrNotFound     = errors.New("token não encontrado")
	ErrInvalidScope = errors.New("permissão desconhecida")
	ErrNoScopes     = errors.New("escolha pelo menos uma permissão")
	ErrInvalidName  = errors.New("o nome precisa ter de 1 a 64 caracteres")
	ErrInvalidKind  = errors.New("tipo de credencial desconhecido")
	ErrExpired      = errors.New("a validade precisa ser no futuro")
	ErrTooMany      = errors.New("você chegou ao limite de tokens; apague um para criar outro")
)

// MaxPersonal: tokens pessoais de uma conta.
const MaxPersonal = 25

// Credential é uma credencial guardada (sem o token, que só existe na emissão).
type Credential struct {
	ID         string       `json:"id"`
	Kind       authctx.Kind `json:"kind"`
	UserID     string       `json:"user_id"`
	ClientID   *string      `json:"client_id,omitempty"`
	Name       string       `json:"name"`
	Scopes     []string     `json:"scopes"`
	CreatedAt  time.Time    `json:"created_at"`
	LastUsedAt *time.Time   `json:"last_used_at,omitempty"`
	ExpiresAt  *time.Time   `json:"expires_at,omitempty"`
}

// New é o pedido de emissão. ExpiresAt nil = não vence.
type New struct {
	Kind     authctx.Kind
	UserID   string
	ClientID string
	// GrantID: a autorização que deu origem ao token (OAuth); apagá-la apaga o token.
	GrantID   string
	Name      string
	Scopes    []string
	ExpiresAt *time.Time
}

func (c Credential) expired(now time.Time) bool {
	return c.ExpiresAt != nil && !now.Before(*c.ExpiresAt)
}

// Context é o que os handlers sabem da credencial do pedido.
func (c Credential) Context() authctx.Credential {
	cred := authctx.Credential{Kind: c.Kind, ID: c.ID, Scopes: c.Scopes}
	if c.ClientID != nil {
		cred.ClientID = *c.ClientID
	}
	return cred
}
