// Package joinrequest é o pedido de entrada em servidor do rank global (#783):
// quem vê um servidor não oculto no rank pede para entrar, e quem tem
// Gerenciar servidor aceita ou recusa.
package joinrequest

import (
	"errors"
	"time"
)

// Situação de um pedido na tabela server_join_requests.
const (
	statusPending   = "pending"
	statusApproved  = "approved"
	statusDeclined  = "declined"
	statusCancelled = "cancelled"
)

// Request é um pedido de entrada.
type Request struct {
	ID        string
	ServerID  string
	UserID    string
	Status    string
	CreatedAt time.Time
}

// Pending é um pedido pendente como a administração vê: quem pediu e quando.
type Pending struct {
	ID          string    `json:"id"`
	UserID      string    `json:"user_id"`
	Username    string    `json:"username"`
	DisplayName string    `json:"display_name"`
	AvatarURL   *string   `json:"avatar_url"`
	CreatedAt   time.Time `json:"created_at"`
	// ConductRecords: quantos registros de má conduta visíveis a pessoa tem (ADR 0100).
	ConductRecords int `json:"conduct_records"`
}

// State é o que quem vê o servidor pode fazer com o pedido.
type State string

const (
	StateNone        State = "none"        // pode pedir
	StatePending     State = "pending"     // já pediu; pode cancelar
	StateDeclined    State = "declined"    // recusado há pouco; pede de novo em RetryAt
	StateMember      State = "member"      // já é membro
	StateBanned      State = "banned"      // banido do servidor
	StateUnavailable State = "unavailable" // o servidor não aparece no rank
)

// Status é a resposta de GET/POST /servers/:id/join-request.
type Status struct {
	State   State      `json:"state"`
	RetryAt *time.Time `json:"retry_at,omitempty"`
}

var (
	ErrNotFound      = errors.New("pedido de entrada não encontrado")
	ErrNotPending    = errors.New("o pedido de entrada já foi resolvido")
	ErrNotListed     = errors.New("este servidor não recebe pedidos de entrada")
	ErrCooldown      = errors.New("pedido recusado há pouco; espere para pedir de novo")
	ErrAlreadyMember = errors.New("você já é membro deste servidor")
	ErrBanned        = errors.New("você foi banido deste servidor")
)
