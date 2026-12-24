// Package retrospectiva: a história do ano de cada pessoa na Salinha
// (docs/adr/0125). Só a própria pessoa vê os números dela, contados na hora
// pelas tabelas que já existem; nada de conteúdo de mensagem nem de id de outra
// pessoa sai daqui.
package retrospectiva

import "errors"

// ErrNotEligible: visitante de call e bot não têm retrospectiva.
var ErrNotEligible = errors.New("esta conta não tem retrospectiva")

// Window é o GET /retrospectiva/janela: o que o app pergunta ao abrir, sem
// contar nada. Preview: ainda não abriu, mas a pessoa é do time e já pode conferir.
type Window struct {
	Open    bool `json:"open"`
	Year    int  `json:"year"`
	Preview bool `json:"preview"`
}

// Report é o GET /retrospectiva. Fechada, só vem a janela. Bloco nulo = não
// há o que contar, e o app não mostra a tela dele.
type Report struct {
	Window
	*Story
}

// Story: os números da pessoa.
type Story struct {
	Person    Person     `json:"person"`
	Days      Days       `json:"days"`
	Messages  *Messages  `json:"messages"`
	Hours     *Hours     `json:"hours"`
	Voice     *Voice     `json:"voice"`
	Lives     *Lives     `json:"lives"`
	Reactions *Reactions `json:"reactions"`
	Badges    *Badges    `json:"badges"`
	Level     int        `json:"level"`
	// Friends: amizades que começaram no ano.
	Friends int `json:"friends"`
	// Gifts: pontos dos presentes de Natal (o raro vale 3 e o dourado, 10).
	Gifts int64 `json:"gifts"`
	// Ranks: até duas posições, só as elogiosas.
	Ranks []Rank `json:"ranks"`
	Title Title  `json:"title"`
}

type Person struct {
	Name      string  `json:"name"`
	AvatarURL *string `json:"avatar_url"`
}

// Days: datas "2006-01-02" em Brasília. Since: quando a conta chegou (ou o
// começo do ano). Total conta os dois extremos. Active: os dias em que a pessoa
// escreveu, reagiu ou esteve em call.
type Days struct {
	Since  string   `json:"since"`
	Until  string   `json:"until"`
	Total  int      `json:"total"`
	Active []string `json:"active"`
	// Newcomer: a conta foi criada dentro do ano (Since é o dia em que chegou).
	Newcomer bool `json:"newcomer"`
}

type Messages struct {
	Total      int       `json:"total"`
	BusiestDay *DayCount `json:"busiest_day"`
	Place      *Place    `json:"place"`
}

type DayCount struct {
	Date  string `json:"date"`
	Count int    `json:"count"`
}

// Place: o canal em que a pessoa mais escreveu. Nulo se ela não o vê mais ou
// se o servidor é privado.
type Place struct {
	Channel string `json:"channel"`
	Server  string `json:"server"`
	Count   int    `json:"count"`
}

// Hours: em quantos dias a pessoa apareceu em cada hora (0 a 23, Brasília).
type Hours struct {
	Favorite int     `json:"favorite"`
	Counts   [24]int `json:"counts"`
}

type Voice struct {
	Seconds        int64      `json:"seconds"`
	LongestSeconds int64      `json:"longest_seconds"`
	People         int        `json:"people"`
	Companion      *Companion `json:"companion"`
}

// Companion: com quem a pessoa passou mais tempo nos canais de voz. Sem id e
// sem @: só o que a tela mostra.
type Companion struct {
	Name      string  `json:"name"`
	AvatarURL *string `json:"avatar_url"`
	Seconds   int64   `json:"seconds"`
}

// Lives: Seconds é o ano inteiro. Recent conta as lives das últimas duas
// semanas do período: a telemetria só guarda isso (ADR 0032).
type Lives struct {
	Seconds int64 `json:"seconds"`
	Recent  int   `json:"recent"`
}

type Reactions struct {
	Given    int       `json:"given"`
	Received int       `json:"received"`
	Favorite *Favorite `json:"favorite"`
}

// Favorite: o emoji que a pessoa mais usou para reagir ("<:id>" no
// personalizado, como em message_reactions).
type Favorite struct {
	Emoji string `json:"emoji"`
	Count int    `json:"count"`
}

type Badges struct {
	Count  int    `json:"count"`
	Rarest Rarest `json:"rarest"`
}

type Rarest struct {
	Category string `json:"category"`
	Tier     int    `json:"tier"`
	Name     string `json:"name"`
	Rarity   string `json:"rarity"`
}

// Métricas das posições.
const (
	MetricMessages  = "messages"
	MetricVoice     = "voice"
	MetricReactions = "reactions"
)

// Rank: entre os Percent% que mais fizeram Metric.
type Rank struct {
	Metric  string `json:"metric"`
	Percent int    `json:"percent"`
}

// Title: o título do ano. Key escolhe a arte no app.
type Title struct {
	Key    string `json:"key"`
	Name   string `json:"name"`
	Reason string `json:"reason"`
}
