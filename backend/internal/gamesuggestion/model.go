// Package gamesuggestion: jogos que a galera quer ver nos servidores de jogos
// da Salinha. Qualquer conta sugere; só o time tech (TECH_TEAM_USER_IDS) vê a
// lista, conferido aqui no servidor.
package gamesuggestion

import (
	"errors"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
)

// MaxGame: o nome do jogo, em caracteres.
const MaxGame = 80

var ErrInvalid = errors.New("escreva o nome de um jogo (até 80 caracteres)")

// Suggestion é uma sugestão como o time vê.
type Suggestion struct {
	ID     string `json:"id"`
	Game   string `json:"game"`
	UserID string `json:"user_id"`
	// Username e DisplayName: de quem sugeriu (só na lista do time).
	Username    string    `json:"username,omitempty"`
	DisplayName string    `json:"display_name,omitempty"`
	CreatedAt   time.Time `json:"created_at"`
}

// Input é o que o app manda.
type Input struct {
	Game string `json:"game"`
}

// View é a resposta do GET: os jogos pedidos (agrupados), as últimas
// sugestões (apps antigos) e se a pessoa pode vê-las. Quem não é do time
// recebe tudo vazio.
type View struct {
	Suggestions []Suggestion `json:"suggestions"`
	Groups      []GameGroup  `json:"groups"`
	// Total: quantas sugestões entraram nos grupos.
	Total   int  `json:"total"`
	CanView bool `json:"can_view"`
}

// normalizeGame junta os espaços (quebra de linha inclusive) e confere o limite.
func normalizeGame(game string) (string, error) {
	game = strings.Join(strings.Fields(game), " ")
	if game == "" || utf8.RuneCountInString(game) > MaxGame {
		return "", ErrInvalid
	}
	return game, nil
}

func newSuggestion(userID, game string, now time.Time) Suggestion {
	return Suggestion{ID: uuid.NewString(), Game: game, UserID: userID, CreatedAt: now}
}
