// Package botapp cuida dos bots da comunidade: criar, editar, token, vitrine e
// instalação nos servidores. O bot é um usuário (users.is_bot, bot_kind 'app')
// mais uma linha em bots; o que ele pode chamar está em apiaccess, e o que ele
// recebe, em botevent.
package botapp

import (
	"encoding/hex"
	"errors"
	"time"
)

const (
	MaxPerOwner  = 10
	MaxPerServer = 25

	maxDescription    = 400
	maxInteractionURL = 2048
	maxNote           = 500
)

const (
	VisibilityPrivate = "private"
	VisibilityPublic  = "public"
)

// Vitrine: none (fora), pending (na fila do time), approved, rejected.
const (
	ListingNone     = "none"
	ListingPending  = "pending"
	ListingApproved = "approved"
	ListingRejected = "rejected"
)

var (
	ErrNotFound           = errors.New("bot não encontrado")
	ErrForbidden          = errors.New("você não pode fazer isso com este bot")
	ErrTooMany            = errors.New("você chegou ao limite de 10 bots")
	ErrServerFull         = errors.New("este servidor chegou ao limite de 25 bots")
	ErrInvalidName        = errors.New("o nome do bot precisa ter de 1 a 32 caracteres visíveis")
	ErrReservedName       = errors.New("este nome é parecido demais com o de um bot da Salinha ou de alguém do time; escolha outro")
	ErrInvalidUsername    = errors.New("o nome de usuário precisa ter de 3 a 32 letras, números ou _")
	ErrUsernameTaken      = errors.New("este nome de usuário já está em uso")
	ErrInvalidDescription = errors.New("a descrição pode ter até 400 caracteres")
	ErrInvalidProfile     = errors.New("bio ou cor inválida")
	ErrInvalidVisibility  = errors.New("a visibilidade precisa ser private ou public")
	ErrInvalidURL         = errors.New("o endereço precisa começar com https:// e ter até 2048 caracteres")
	ErrListingPrivate     = errors.New("deixe o bot público antes de pedir para entrar na vitrine")
	ErrListingIncomplete  = errors.New("escreva uma descrição antes de pedir para entrar na vitrine")
	ErrInvalidTransition  = errors.New("esta mudança não vale para o estado atual da vitrine")
	ErrInvalidNote        = errors.New("diga o motivo, em até 500 caracteres")
	ErrCannotGrant        = errors.New("você não pode dar ao bot uma permissão que não tem")
	ErrRoleHierarchy      = errors.New("o cargo do bot está acima do seu")
)

// Bot é a ficha completa, como o dono e o próprio bot veem.
type Bot struct {
	PublicBot
	OwnerID         *string `json:"owner_id"`
	Listing         string  `json:"listing"`
	ListingNote     *string `json:"listing_note"`
	InteractionsURL *string `json:"interactions_url"`
	// InteractionsDisabledAt: o endereço falhou demais e foi desligado;
	// InteractionsError é a última falha. Salvar o endereço de novo religa.
	InteractionsDisabledAt *time.Time `json:"interactions_disabled_at"`
	InteractionsError      *string    `json:"interactions_error"`
	PublicKey              HexKey     `json:"public_key"`
	Suspended              bool       `json:"suspended"`
	UpdatedAt              time.Time  `json:"updated_at"`
}

// PublicBot é o que qualquer pessoa vê de um bot público.
type PublicBot struct {
	ID          string  `json:"id"`
	Username    string  `json:"username"`
	Name        string  `json:"name"`
	AvatarURL   *string `json:"avatar_url"`
	BannerURL   *string `json:"banner_url"`
	AccentColor *string `json:"accent_color"`
	Bio         string  `json:"bio"`
	Description string  `json:"description"`
	// Owner: quem responde pelo bot; nil se a conta foi apagada.
	Owner      *Owner `json:"owner"`
	Visibility string `json:"visibility"`
	// ReadsMessages: pede para ler as mensagens dos canais que enxerga.
	ReadsMessages      bool      `json:"reads_messages"`
	DefaultPermissions int64     `json:"default_permissions"`
	Verified           bool      `json:"verified"`
	ServerCount        int       `json:"server_count"`
	CreatedAt          time.Time `json:"created_at"`
}

// Owner é o dono como os outros o veem.
type Owner struct {
	ID          string `json:"id"`
	DisplayName string `json:"display_name"`
}

// ownerOf: nil sem dono.
func ownerOf(id, name *string) *Owner {
	if id == nil || name == nil {
		return nil
	}
	return &Owner{ID: *id, DisplayName: *name}
}

// HexKey sai em hexadecimal no JSON (como a chave pública do Discord).
type HexKey []byte

func (k HexKey) MarshalText() ([]byte, error) { return []byte(hex.EncodeToString(k)), nil }

func (b Bot) ownedBy(userID string) bool {
	return userID != "" && b.OwnerID != nil && *b.OwnerID == userID
}

// Installed é um bot instalado, visto por quem gerencia o servidor.
type Installed struct {
	Bot         PublicBot `json:"bot"`
	RoleID      *string   `json:"role_id"`
	Permissions int64     `json:"permissions"`
	// ReadsMessages: este servidor aceitou que o bot leia as mensagens.
	ReadsMessages bool      `json:"reads_messages"`
	InstalledBy   *string   `json:"installed_by"`
	InstalledAt   time.Time `json:"installed_at"`
}

// BotServer é um servidor onde o bot está, visto pelo bot.
type BotServer struct {
	ID            string `json:"id"`
	Name          string `json:"name"`
	IconURL       string `json:"icon_url"`
	OwnerID       string `json:"owner_id"`
	Permissions   int64  `json:"permissions"`
	ReadsMessages bool   `json:"reads_messages"`
	roleID        string
}

// Create é o pedido de bot novo.
type Create struct {
	Name        string `json:"name"`
	Username    string `json:"username"`
	Description string `json:"description"`
}

// Patch: nil = não mexe. AccentColor e InteractionsURL vazios tiram.
type Patch struct {
	Name               *string `json:"name"`
	Description        *string `json:"description"`
	Bio                *string `json:"bio"`
	AccentColor        *string `json:"accent_color"`
	Visibility         *string `json:"visibility"`
	ReadsMessages      *bool   `json:"reads_messages"`
	DefaultPermissions *int64  `json:"default_permissions"`
	InteractionsURL    *string `json:"interactions_url"`
}

// changesProfile: mexe no que fica em users e aparece para os outros.
func (p Patch) changesProfile() bool {
	return p.Name != nil || p.Bio != nil || p.AccentColor != nil
}

// changesListing: mexe no que o time olhou para aprovar.
func (p Patch) changesListing() bool {
	return p.changesProfile() || p.Description != nil
}
