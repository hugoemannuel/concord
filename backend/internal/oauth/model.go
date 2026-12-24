// Package oauth é o servidor de autorização (OAuth 2.1) dos programas que a
// pessoa liga à conta dela, hoje pelo MCP: quem pede, o que a pessoa permitiu, o
// código de uso único e a renovação. O token de acesso em si (so_) é do pacote
// apicredential.
package oauth

import (
	"errors"
	"time"
)

var (
	ErrInvalidRedirect = errors.New("endereço de volta inválido")
	ErrUnknownClient   = errors.New("programa desconhecido")
	// ErrClientUnavailable: a ficha do programa não respondeu agora.
	ErrClientUnavailable = errors.New("a ficha do programa não respondeu")
	ErrTooManyClients    = errors.New("registros demais")
	ErrNotFound          = errors.New("ligação não encontrada")
	// ErrInvalidGrant: código ou token de renovação que não vale (mais).
	ErrInvalidGrant = errors.New("a autorização não vale mais")
)

const (
	CodeTTL    = 60 * time.Second
	AccessTTL  = time.Hour
	RefreshTTL = 60 * 24 * time.Hour
	// MaxGrants: ligações de uma conta; acima disso sai a parada há mais tempo.
	MaxGrants = 50
	// MaxClients: teto dos registros dinâmicos guardados.
	MaxClients = 20000
)

// Client é um programa que pode pedir acesso.
type Client struct {
	// ID: a URL da ficha (Client ID Metadata Document) ou o id do registro dinâmico.
	ID           string
	Name         string
	RedirectURIs []string
}

// Grant é uma ligação que a pessoa autorizou: a família de tokens de um programa.
type Grant struct {
	UserID     string
	ClientID   string
	ClientName string
	Scopes     []string
	Resource   string
	// SessionVersion: users.token_version na hora do "sim"; encerrar as sessões derruba.
	SessionVersion int
}

// Code é o pedido de troca que vai para o programa pelo endereço de volta.
type Code struct {
	Grant
	RedirectURI string
	Challenge   string
	ExpiresAt   time.Time
}

// Connection é uma ligação como a pessoa vê em "IAs ligadas".
type Connection struct {
	ID         string    `json:"id"`
	ClientName string    `json:"client_name"`
	ClientHost string    `json:"client_host"`
	Scopes     []string  `json:"scopes"`
	CreatedAt  time.Time `json:"created_at"`
	LastUsedAt time.Time `json:"last_used_at"`
}
