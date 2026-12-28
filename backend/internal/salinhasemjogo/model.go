// Package salinhasemjogo é o Salinhas em Jogo (#829): servidores participantes
// publicam vagas para completar o time ou lançam desafios para outro servidor.
// Quem pega um lugar numa partida de outro servidor entra como visitante só na
// call dela (internal/guest, ADR 0106) e recebe o link na DM do Salinha Bot.
// Spec: docs/superpowers/specs/2026-12-17-salinhas-em-jogo-design.md.
package salinhasemjogo

import (
	"errors"
	"time"
)

// Kind: o tipo da partida.
type Kind string

const (
	KindVagas Kind = "vagas" // completar o time
	KindDuelo Kind = "duelo" // servidor contra servidor
)

// Audience: onde a partida aparece e quem pode pegar lugar.
type Audience string

const (
	AudienceNetwork Audience = "network" // rede de servidores participantes
	AudienceServer  Audience = "server"  // somente membros do servidor de origem
)

// Side: o lado do lugar. Nas vagas só existe o A.
type Side string

const (
	SideA Side = "a" // quem publicou
	SideB Side = "b" // quem aceitou o desafio
)

// Situação da partida na tabela sej_matches.
const (
	statusOpen      = "open"
	statusCancelled = "cancelled"
	statusEnded     = "ended"
)

// Limites (spec, seção Decisões).
const (
	MinVagas      = 2
	MaxVagas      = 10
	MinDuelo      = 1
	MaxDuelo      = 5
	MaxGameRunes  = 64
	MaxNoteRunes  = 200
	MaxOpenByUser = 3
	// MinLead e MaxLead: o horário fica entre agora+5 min e agora+7 dias.
	MinLead = 5 * time.Minute
	MaxLead = 7 * 24 * time.Hour
	// AccessAfterStart: o acesso de visitante e a partida em "Minhas partidas"
	// duram até 3 h depois do horário marcado.
	AccessAfterStart = 3 * time.Hour
)

// Match é a partida como o banco guarda.
type Match struct {
	ID                 string
	Kind               Kind
	Audience           Audience
	ServerID           string
	ChannelID          string
	CreatedBy          string
	Game               string
	Note               string
	StartsAt           time.Time
	TeamSize           int
	Status             string
	ChallengerServerID *string
	CreatedAt          time.Time
	// Origin: o endereço do app de quem publicou (links das DMs do varredor).
	Origin string
}

// endsAt: quando o acesso de quem pegou lugar acaba.
func (m Match) endsAt() time.Time { return m.StartsAt.Add(AccessAfterStart) }

// Seat é um lugar. UserID nulo e Placeholder falso = livre.
type Seat struct {
	Side        Side
	Position    int
	UserID      *string
	Placeholder bool
	GuestPassID *string
}

// ServerRef: nome e ícone de um servidor como a partida mostra.
type ServerRef struct {
	ID      string  `json:"id"`
	Name    string  `json:"name"`
	IconURL *string `json:"icon_url"`
}

// SeatView é o lugar como o app recebe.
type SeatView struct {
	Side        Side    `json:"side"`
	Position    int     `json:"position"`
	UserID      *string `json:"user_id"`
	DisplayName string  `json:"display_name,omitempty"`
	AvatarURL   *string `json:"avatar_url,omitempty"`
	Placeholder bool    `json:"placeholder"`
}

// MatchView é a partida como o app recebe.
type MatchView struct {
	ID          string     `json:"id"`
	Kind        Kind       `json:"kind"`
	Audience    Audience   `json:"audience"`
	Server      ServerRef  `json:"server"`
	Challenger  *ServerRef `json:"challenger"`
	ChannelID   string     `json:"channel_id"`
	ChannelName string     `json:"channel_name"`
	CreatedBy   string     `json:"created_by"`
	Game        string     `json:"game"`
	Note        string     `json:"note"`
	StartsAt    time.Time  `json:"starts_at"`
	TeamSize    int        `json:"team_size"`
	Status      string     `json:"status"`
	Seats       []SeatView `json:"seats"`
}

// PublishInput é o pedido de POST /salinhas.
type PublishInput struct {
	Kind      Kind      `json:"kind"`
	Audience  Audience  `json:"audience"`
	ServerID  string    `json:"server_id"`
	ChannelID string    `json:"channel_id"`
	Game      string    `json:"game"`
	Note      string    `json:"note"`
	StartsAt  time.Time `json:"starts_at"`
	TeamSize  int       `json:"team_size"`
	// Filled: nas vagas, quantos lugares além de quem publica já estão
	// ocupados por gente da call ("já temos").
	Filled int `json:"filled"`
	// PostChannelID: o canal de texto em que o Salinha Bot chama o time
	// (vazio = o canal configurado do servidor ou o primeiro de texto).
	PostChannelID string `json:"post_channel_id"`
	// Origin: o endereço que o app usou (preenchido pelo handler).
	Origin string `json:"-"`
}

var (
	ErrNotFound           = errors.New("partida não encontrada")
	ErrGone               = errors.New("esta partida já foi cancelada ou terminou")
	ErrFull               = errors.New("não há lugar livre nesta partida")
	ErrAlreadyIn          = errors.New("você já tem um lugar nesta partida")
	ErrNotParticipating   = errors.New("este servidor não participa do Salinhas em Jogo")
	ErrNotMember          = errors.New("você não é membro deste servidor")
	ErrBanned             = errors.New("você não pode entrar nas partidas deste servidor")
	ErrForbidden          = errors.New("você não pode fazer isso nesta partida")
	ErrTooManyOpen        = errors.New("você já tem 3 partidas abertas")
	ErrInvalidKind        = errors.New("tipo de partida inválido")
	ErrInvalidAudience    = errors.New("este tipo de partida não aceita esse alcance")
	ErrInvalidSize        = errors.New("tamanho do time inválido")
	ErrInvalidGame        = errors.New("o nome do jogo precisa ter de 1 a 64 caracteres")
	ErrInvalidNote        = errors.New("o recado pode ter até 200 caracteres")
	ErrInvalidTime        = errors.New("o horário precisa ser entre daqui a 5 minutos e daqui a 7 dias")
	ErrInvalidChannel     = errors.New("escolha um canal de voz do servidor")
	ErrAgeRestricted      = errors.New("canal 18+ não recebe partida: ele não aceita visitantes")
	ErrNotDuel            = errors.New("só duelos têm desafio")
	ErrAlreadyAccepted    = errors.New("outro servidor já aceitou este desafio")
	ErrSameServer         = errors.New("o servidor não pode desafiar a si mesmo")
	ErrNoChallenger       = errors.New("ninguém aceitou este desafio ainda")
	ErrCannotAccept       = errors.New("só quem pode gerenciar o servidor aceita o desafio")
	ErrInvalidPostChannel = errors.New("escolha um canal de texto do servidor para avisar o time")
)
