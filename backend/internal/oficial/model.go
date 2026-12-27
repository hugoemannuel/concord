// Package oficial cuida do servidor oficial da Salinha (servers.official, no máximo
// um): toda conta nova nasce dentro dele, decide na primeira abertura se fica e
// volta quando quiser. O que ele não conta (servidor em comum, rank, aniversários)
// está nas consultas de cada domínio. Ver docs/adr/0142-servidor-oficial.md.
package oficial

import "errors"

var (
	ErrNoServer  = errors.New("não há servidor oficial aqui")
	ErrNotMember = errors.New("você não está no servidor oficial")
)

// View é o servidor oficial como a pessoa o vê.
type View struct {
	ServerID    string  `json:"server_id"`
	Name        string  `json:"name"`
	IconURL     *string `json:"icon_url"`
	MemberCount int     `json:"member_count"`
	Level       int     `json:"level"`
	IsMember    bool    `json:"is_member"`
	// IntroPending: é membro e ainda não respondeu à janela da primeira abertura.
	IntroPending bool `json:"intro_pending"`
}
