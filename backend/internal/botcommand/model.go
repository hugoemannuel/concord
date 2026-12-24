// Package botcommand guarda os comandos com barra dos bots e diz quais cada
// pessoa vê em cada canal. Usar um comando é com o pacote interaction.
package botcommand

import (
	"errors"
	"slices"
)

const (
	MaxCommands = 50
	MaxOptions  = 25
	MaxChoices  = 25
	// MaxText: letras de uma opção de texto (o mesmo teto de uma mensagem).
	MaxText = 4000

	maxDescription = 100
	maxChoiceText  = 100
	// maxInteger: o maior inteiro que o JSON de qualquer linguagem guarda sem perder.
	maxInteger = 1<<53 - 1
	// maxListBytes: um canal pode ter 25 bots; a lista inteira vai para cada pessoa.
	maxListBytes = 64 << 10
)

// Tipos de opção (contrato público).
const (
	String  = "string"
	Integer = "integer"
	Number  = "number"
	Boolean = "boolean"
	User    = "user"
	Channel = "channel"
	Role    = "role"
)

var types = []string{String, Integer, Number, Boolean, User, Channel, Role}

// Command é um comando como o app o mostra e o bot o registrou.
type Command struct {
	Name        string   `json:"name"`
	Description string   `json:"description"`
	Options     []Option `json:"options"`
}

// Option é uma opção do comando. Min e Max são o valor, no número, e o tamanho,
// no texto.
type Option struct {
	Name        string   `json:"name"`
	Description string   `json:"description"`
	Type        string   `json:"type"`
	Required    bool     `json:"required,omitempty"`
	Choices     []Choice `json:"choices,omitempty"`
	Min         *float64 `json:"min,omitempty"`
	Max         *float64 `json:"max,omitempty"`
}

// Choice é uma das escolhas prontas de uma opção; Value é texto ou número.
type Choice struct {
	Name  string `json:"name"`
	Value any    `json:"value"`
}

// Source é de onde veio a lista: cada origem troca só a sua.
type Source string

const (
	// FromAPI: PUT /bots/@me/commands.
	FromAPI Source = "api"
	// FromRules: as regras do bot sem código. Ganha da API no mesmo nome.
	FromRules Source = "rules"
)

// Bot é um bot e os comandos dele, como o app recebe.
type Bot struct {
	ID          string    `json:"id"`
	Username    string    `json:"username"`
	DisplayName string    `json:"display_name"`
	AvatarURL   *string   `json:"avatar_url"`
	Commands    []Command `json:"commands"`
}

// ErrNotFound: o bot não tem este comando, saiu do servidor ou não vê o canal.
var ErrNotFound = errors.New("Este comando não existe mais.")

// merge junta as listas de duas origens; no mesmo nome vale a primeira.
func merge(first, second []Command) []Command {
	out := slices.Clone(first)
	for _, c := range second {
		if !slices.ContainsFunc(first, func(f Command) bool { return f.Name == c.Name }) {
			out = append(out, c)
		}
	}
	return out
}
