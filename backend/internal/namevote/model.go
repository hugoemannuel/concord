// Package namevote é a votação do novo nome da Salinha: todo usuário sugere
// nomes e vota em um; ela fecha na data de VOTACAO_NOME_ATE e o Salinha Bot
// avisa o time tech com o resultado (docs/superpowers/specs/2026-11-30-votacao-nome-salinha-design.md).
package namevote

import (
	"errors"
	"time"
)

var (
	ErrInvalidName = errors.New("nome inválido")
	ErrNotFound    = errors.New("sugestão não encontrada")
	ErrClosed      = errors.New("votação encerrada")
	ErrLimit       = errors.New("limite de sugestões atingido")
	ErrForbidden   = errors.New("só o time tech pode remover sugestões")
	ErrDisabled    = errors.New("nenhuma votação de nome aberta")
	ErrNameTaken   = errors.New("nome já sugerido")
)

// MaxSuggestions: quantos nomes cada pessoa pode sugerir.
const MaxSuggestions = 2

// Option é um nome da lista, com os votos que tem.
type Option struct {
	ID             string    `json:"id"`
	Name           string    `json:"name"`
	AuthorID       string    `json:"author_id"`
	AuthorUsername string    `json:"author_username"`
	Votes          int       `json:"votes"`
	CreatedAt      time.Time `json:"created_at"`
}

// Tally é a contagem de todos: as opções, da mais nova para a mais antiga.
type Tally struct {
	Options []Option `json:"options"`
	Total   int      `json:"total"`
}

// View é o que GET /name-vote devolve para quem pede.
type View struct {
	EndsAt time.Time `json:"ends_at"`
	Closed bool      `json:"closed"`
	Tally
	MyVote        *string `json:"my_vote"`
	MySuggestions int     `json:"my_suggestions"`
	CanModerate   bool    `json:"can_moderate"`
}
