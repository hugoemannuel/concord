// Package invitelink é o link próprio do servidor (/convite/turma-da-bia) e os
// convites com validade e limite de usos (docs/adr/0114). O código permanente e
// a entrada de membros continuam no domínio server, que resolve o resto por aqui
// (server.InviteLinks).
package invitelink

import (
	"errors"
	"time"
)

const (
	// MaxNameChanges: trocas do nome por servidor a cada NameWindow.
	MaxNameChanges = 5
	NameWindow     = 24 * time.Hour
	// MaxActiveLinks: convites com validade ativos por servidor.
	MaxActiveLinks = 50
	// StaleGrace: vencido ou esgotado fica esse tempo no banco, para quem abre o
	// link ler o motivo; depois a faxina apaga.
	StaleGrace = 7 * 24 * time.Hour
)

var (
	ErrInvalidName    = errors.New("use de 3 a 25 letras minúsculas sem acento, números ou hífen")
	ErrReservedName   = errors.New("esse nome é reservado")
	ErrNameTaken      = errors.New("esse nome já está em uso")
	ErrTooManyChanges = errors.New("limite de trocas do link próprio atingido")
	ErrInvalidOptions = errors.New("validade ou limite de usos inválido")
	ErrTooManyLinks   = errors.New("o servidor já tem convites ativos demais")
	ErrLinkNotFound   = errors.New("convite não encontrado")
)

// Name é o link próprio do servidor; Name vazio = não tem.
type Name struct {
	Name        string `json:"name"`
	ChangesLeft int    `json:"changes_left"`
	// RetryAt: quando dá para trocar de novo (só com ChangesLeft 0).
	RetryAt *time.Time `json:"retry_at,omitempty"`
}

// Check diz se o nome pode ser usado; Reason: invalid, reserved ou taken.
type Check struct {
	Name      string `json:"name"`
	Available bool   `json:"available"`
	Reason    string `json:"reason,omitempty"`
}

// Options é o que a pessoa escolhe no convite. ExpiresIn em segundos (0 = nunca
// vence); MaxUses 0 = sem limite.
type Options struct {
	ExpiresIn int `json:"expires_in"`
	MaxUses   int `json:"max_uses"`
}

// Link é um convite com validade ou limite de usos.
type Link struct {
	ID          string     `json:"id"`
	Code        string     `json:"code"`
	CreatedBy   string     `json:"created_by"`
	CreatorName string     `json:"creator_name"`
	MaxUses     int        `json:"max_uses"`
	Uses        int        `json:"uses"`
	ExpiresAt   *time.Time `json:"expires_at"`
	CreatedAt   time.Time  `json:"created_at"`
}

var (
	allowedExpiries = map[int]bool{0: true, 1800: true, 3600: true, 21600: true, 43200: true, 86400: true, 604800: true}
	allowedMaxUses  = map[int]bool{0: true, 1: true, 5: true, 10: true, 25: true, 50: true, 100: true}
)

func (o Options) valid() bool { return allowedExpiries[o.ExpiresIn] && allowedMaxUses[o.MaxUses] }

// expiry: o instante em que o convite vence (nil = nunca).
func (o Options) expiry(now time.Time) *time.Time {
	if o.ExpiresIn == 0 {
		return nil
	}
	at := now.Add(time.Duration(o.ExpiresIn) * time.Second)
	return &at
}
