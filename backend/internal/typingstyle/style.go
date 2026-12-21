// Package typingstyle é o "digitando" personalizado de cada conta: a animação
// (catálogo fechado) e a frase (uma pronta ou uma escrita pela pessoa) que os
// outros veem quando ela digita. O servidor põe o estilo salvo no evento de
// digitar; o app nunca o manda (docs/adr/0118-icone-do-app-e-digitando-personalizado.md).
package typingstyle

import (
	"errors"
	"slices"
)

// DefaultAnimation: os três pontinhos.
const DefaultAnimation = "pontinhos"

// animations: os desenhos moram no app (features/typingStyle). Um app que não
// conhece o id mostra os pontinhos.
var animations = []string{DefaultAnimation, "onda", "teclado", "lapis", "foguete", "cafe", "coracao", "equalizador", "estrelas"}

// Phrase: uma frase pronta. Vem depois do nome da pessoa; o app põe o "…".
type Phrase struct {
	ID   string `json:"id"`
	Text string `json:"text"`
}

// phrases: a frase padrão ("está digitando") não entra: é phrase_id vazio.
var phrases = []Phrase{
	{"textao", "tá escrevendo um textão"},
	{"pensando", "tá pensando na resposta"},
	{"caprichando", "tá caprichando na resposta"},
	{"catando-milho", "tá catando milho no teclado"},
	{"apagando", "tá escrevendo e apagando"},
	{"palavra-certa", "tá procurando a palavra certa"},
	{"fofoca", "tá chegando com fofoca"},
	{"ja-vai", "já vai responder, calma"},
	{"cafe", "tá digitando entre um café e outro"},
	{"argumento", "tá montando o argumento"},
	{"piada", "tá preparando uma piada"},
}

var (
	ErrUnknownAnimation = errors.New("essa animação não existe")
	ErrUnknownPhrase    = errors.New("essa frase não existe")
)

// Style é o que fica salvo na conta. Text (a frase da pessoa) e PhraseID (uma
// pronta) não valem juntos; os dois vazios são a frase padrão.
type Style struct {
	Animation string
	PhraseID  string
	Text      string
}

// Animations devolve os ids do catálogo, na ordem da tela.
func Animations() []string { return slices.Clone(animations) }

// Phrases devolve as frases prontas, na ordem da tela.
func Phrases() []Phrase { return slices.Clone(phrases) }

// Normalize confere a escolha e devolve como ela é gravada: sem animação vale
// a padrão, e o texto da pessoa ganha da frase pronta.
func Normalize(in Style) (Style, error) {
	if in.Animation == "" {
		in.Animation = DefaultAnimation
	}
	if !slices.Contains(animations, in.Animation) {
		return Style{}, ErrUnknownAnimation
	}
	text, err := CleanText(in.Text)
	if err != nil {
		return Style{}, err
	}
	if text != "" {
		return Style{Animation: in.Animation, Text: text}, nil
	}
	if in.PhraseID != "" && phraseText(in.PhraseID) == "" {
		return Style{}, ErrUnknownPhrase
	}
	return Style{Animation: in.Animation, PhraseID: in.PhraseID}, nil
}

// Phrase é a frase que aparece depois do nome ("" = a padrão).
func (s Style) Phrase() string {
	if s.Text != "" {
		return s.Text
	}
	return phraseText(s.PhraseID)
}

func phraseText(id string) string {
	for _, p := range phrases {
		if p.ID == id {
			return p.Text
		}
	}
	return ""
}
