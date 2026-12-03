// Package previa decide quem vê um recurso em prévia do time
// (PREVIA_DO_TIME): com o recurso na lista, só o time da Salinha
// (TECH_TEAM_USER_IDS) vê e usa; fora da lista, todo mundo. O cmd monta o
// Gate uma vez e passa o predicado de cada recurso para o serviço dele.
package previa

import "strings"

// Os recursos que podem ficar em prévia. A conta da Riot segue Palpites.
const (
	Creditos = "creditos"
	Palpites = "palpites"
)

// Nenhum: nada em prévia (sem aviso no log). O deploy não apaga a linha do
// .env quando a variable fica vazia; para tirar o último recurso da prévia,
// a lista vira "nenhum".
const Nenhum = "nenhum"

var known = map[string]bool{Creditos: true, Palpites: true}

// Gate: os recursos em prévia e quem é do time.
type Gate struct {
	features map[string]bool
	team     map[string]bool
}

// New monta o Gate com a lista de PREVIA_DO_TIME e o time. Devolve também
// os nomes desconhecidos (ignorados), para o boot avisar no log.
func New(features, team []string) (*Gate, []string) {
	g := &Gate{features: map[string]bool{}, team: map[string]bool{}}
	var unknown []string
	for _, f := range features {
		f = strings.ToLower(strings.TrimSpace(f))
		switch {
		case known[f]:
			g.features[f] = true
		case f != "" && f != Nenhum:
			unknown = append(unknown, f)
		}
	}
	for _, id := range team {
		g.team[strings.TrimSpace(id)] = true
	}
	return g, unknown
}

// Visible: nil quando o recurso não está em prévia (todo mundo vê); senão,
// o predicado "é do time".
func (g *Gate) Visible(feature string) func(userID string) bool {
	if g == nil || !g.features[feature] {
		return nil
	}
	return func(userID string) bool { return userID != "" && g.team[userID] }
}
