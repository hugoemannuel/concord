package server

import (
	"time"

	"gin-quickstart/backend/internal/cosmetics"
	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/namestyle"
)

type Server struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	IconURL string `json:"icon_url"`
	OwnerID string `json:"owner_id"`
	// Canal de texto onde vão os avisos do servidor (aniversários…). Se o
	// escolhido não existe mais, é o primeiro canal de texto.
	PrimaryChannelID *string `json:"primary_channel_id,omitempty"`
	// Official: o servidor oficial da Salinha, em que toda conta nasce (ADR 0144).
	Official bool `json:"official,omitempty"`
	// SuspendedAt / SuspendedReason: suspensão reversível pelo painel do time (ADR 0154).
	// Sem omitempty: na reativação, server:update manda null e "" explicitamente.
	SuspendedAt     *time.Time `json:"suspended_at"`
	SuspendedReason string     `json:"suspended_reason"`
	CreatedAt       time.Time  `json:"created_at"`
	UpdatedAt       time.Time  `json:"updated_at"`
}

type ServerMember struct {
	ServerID    string          `json:"server_id"`
	UserID      string          `json:"user_id"`
	Username    string          `json:"username"`
	DisplayName string          `json:"display_name"`
	AvatarURL   *string         `json:"avatar_url,omitempty"`
	NameStyle   namestyle.Style `json:"name_style"`
	// Look: a faixa e a moldura (#482).
	cosmetics.Look
	// Nickname: apelido neste servidor (null = sem; vale o display_name).
	Nickname *string `json:"nickname"`
	IsBot    bool    `json:"is_bot"`
	// Role é legado (apps de antes dos cargos): "admin" se o membro pode
	// gerenciar canais. Os cargos de verdade estão em RoleIDs.
	Role      string    `json:"role"`
	RoleIDs   []string  `json:"role_ids"`
	JoinedAt  time.Time `json:"joined_at"`
	UpdatedAt time.Time `json:"updated_at"`
	// MemberProfile: os campos que a pessoa sobrescreveu neste servidor (ausente
	// = só o perfil global). AvatarURL, NameStyle e Look acima já são os efetivos.
	MemberProfile *memberprofile.Overrides `json:"member_profile,omitempty"`
}

type ServerInvite struct {
	ID              string     `json:"id"`
	ServerID        string     `json:"server_id"`
	ServerName      string     `json:"server_name,omitempty"`
	ServerIconURL   *string    `json:"server_icon_url,omitempty"`
	InviterID       string     `json:"inviter_id"`
	InviterUsername string     `json:"inviter_username,omitempty"`
	InviteeID       string     `json:"invitee_id"`
	InviteeUsername string     `json:"invitee_username,omitempty"`
	Status          string     `json:"status"`
	CreatedAt       time.Time  `json:"created_at"`
	RespondedAt     *time.Time `json:"responded_at,omitempty"`
}

type UpdateEvent struct {
	ServerID string `json:"server_id"`
	Server   Server `json:"server"`
}

type DeleteEvent struct {
	ServerID string `json:"server_id"`
}

type MemberJoinEvent struct {
	ServerID string       `json:"server_id"`
	Member   ServerMember `json:"member"`
	// Quiet: a pessoa entrou sem escolher (AdmitQuietly). Os apps atualizam a lista e
	// os bots só ficam sabendo quando ela decide ficar.
	Quiet bool `json:"-"`
}

type MemberLeaveEvent struct {
	ServerID string `json:"server_id"`
	UserID   string `json:"user_id"`
}

// MutualServer é um servidor em comum com outra pessoa (cartão de perfil).
type MutualServer struct {
	ID      string  `json:"id"`
	Name    string  `json:"name"`
	IconURL *string `json:"icon_url,omitempty"`
}
