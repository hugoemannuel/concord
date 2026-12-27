// Package serverranking é o rank global de servidores (#756): o top pelo nível
// do servidor (internal/serverlevel, ADR 0016) e a opção de mostrar ou ocultar
// nome e ícone para quem não é membro.
package serverranking

import "gin-quickstart/backend/internal/serverprofile"

const (
	// DefaultLimit e MaxLimit: o rank é o top 100, como o de pessoas.
	DefaultLimit = 100
	MaxLimit     = 100
)

// Entry é uma linha do rank. Position começa em 1. Servidor oculto visto por
// quem não é membro vem com Hidden e sem ServerID, Name, IconURL e Banner.
type Entry struct {
	Position    int     `json:"position"`
	ServerID    string  `json:"server_id"`
	Name        string  `json:"name"`
	IconURL     *string `json:"icon_url"`
	Hidden      bool    `json:"hidden"`
	IsMember    bool    `json:"is_member"`
	MemberCount int     `json:"member_count"`
	Level       int     `json:"level"`
	XP          int64   `json:"xp"`
	// Banner: o do perfil do servidor (#907); nil = usa o padrão ou não é para ver.
	Banner *serverprofile.Art `json:"banner,omitempty"`
	// show: servers.show_in_ranking. Fica fora do JSON: só a censura usa.
	show bool
}

// Mine é a posição de um servidor de que quem pediu é membro.
type Mine struct {
	ServerID string  `json:"server_id"`
	Name     string  `json:"name"`
	IconURL  *string `json:"icon_url"`
	Position int     `json:"position"`
	Level    int     `json:"level"`
	XP       int64   `json:"xp"`
}

// Ranking é a resposta de GET /server-ranking.
type Ranking struct {
	Entries []Entry `json:"entries"`
	Mine    []Mine  `json:"mine"`
}
