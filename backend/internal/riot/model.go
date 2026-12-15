// Package riot guarda a conta da Riot que a pessoa informa (Riot ID →
// PUUID, sem login da Riot) e implementa palpite.Resolver para o League of
// Legends: acha a partida em andamento (spectator-v5) e lê o resultado
// (match-v5). O TFT (tft.go) é outro palpite.Resolver, com a chave própria.
// Só o resultado de quem transmite; nada sobre outros jogadores. ADR 0081 e
// 0098.
package riot

import (
	"errors"
	"sort"
	"time"
)

// Account: a conta informada (riot_contas).
type Account struct {
	UserID    string
	RiotID    string
	PUUID     string
	Platform  string
	CreatedAt time.Time
}

// View é o que GET/PUT/DELETE /riot/conta devolvem.
type View struct {
	Enabled   bool     `json:"enabled"`
	Linked    bool     `json:"linked"`
	RiotID    string   `json:"riot_id"`
	Platform  string   `json:"platform"`
	Platforms []string `json:"platforms"`
}

// LinkInput: PUT /riot/conta.
type LinkInput struct {
	RiotID   string `json:"riot_id"`
	Platform string `json:"platform"`
}

// DefaultPlatform: o servidor do LoL quando a pessoa não escolhe.
const DefaultPlatform = "br1"

// regions: a rota regional (account-v1 e match-v5) de cada plataforma.
var regions = map[string]string{
	"br1": "americas", "la1": "americas", "la2": "americas", "na1": "americas",
	"euw1": "europe", "eun1": "europe", "tr1": "europe", "ru": "europe",
	"kr": "asia", "jp1": "asia",
	"oc1": "sea",
}

// Platforms: as plataformas aceitas, em ordem.
func Platforms() []string {
	out := make([]string, 0, len(regions))
	for p := range regions {
		out = append(out, p)
	}
	sort.Strings(out)
	return out
}

// RegionOf: a rota regional da plataforma ("" se não é aceita).
func RegionOf(platform string) string { return regions[platform] }

var (
	ErrInvalidRiotID = errors.New("Riot ID inválido: use nome#tag")
	ErrRiotNotFound  = errors.New("Riot ID não encontrado nessa região")
	ErrDisabled      = errors.New("integração com a Riot desligada")
	ErrRateLimited   = errors.New("a Riot pediu para esperar; tente de novo em instantes")
	// ErrRiotUnavailable: a Riot respondeu 5xx ou não respondeu. O texto é o
	// mesmo que o app já mostra para código desconhecido.
	ErrRiotUnavailable = errors.New("Não deu para salvar agora. Tente de novo em instantes.")
)
