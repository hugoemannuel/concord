// Package boasvindas é a apresentação que o dono monta para quem entra no
// servidor: uma mensagem com canais sugeridos, regras que a pessoa precisa
// aceitar e perguntas cujas respostas dão cargos. Desligada por padrão. Quem
// barra quem não aceitou as regras é o internal/permission (rules_gate.go).
// Ver docs/adr/0119-boas-vindas-guiadas-do-servidor.md.
package boasvindas

import (
	"errors"
	"slices"

	"gin-quickstart/backend/internal/permission"
)

// Limites do que o dono monta (os mesmos do app, em features/boasvindas/lib/limits.ts).
const (
	MaxMessage        = 1000
	MaxChannels       = 5
	MaxRules          = 16
	MaxRule           = 300
	MaxQuestions      = 5
	MaxQuestion       = 150
	MaxOptions        = 10
	MaxOption         = 80
	MaxRolesPerOption = 5
)

var (
	ErrNotMember      = permission.ErrNotMember
	ErrEmpty          = errors.New("escreva uma mensagem, uma regra ou uma pergunta antes de ligar as boas-vindas")
	ErrTooLong        = errors.New("algum texto das boas-vindas está vazio ou passou do tamanho")
	ErrTooMany        = errors.New("as boas-vindas passaram do limite de regras, perguntas, respostas, canais ou cargos")
	ErrNoOptions      = errors.New("toda pergunta precisa de pelo menos uma resposta")
	ErrRolePower      = errors.New("uma resposta não pode dar cargo com permissão de moderação ou administração")
	ErrRoleHierarchy  = errors.New("para pôr um cargo numa resposta, você precisa de Gerenciar cargos e de um cargo acima dele")
	ErrRulesChanged   = errors.New("as regras mudaram: leia de novo antes de aceitar")
	ErrDisabled       = errors.New("este servidor não tem boas-vindas ligadas")
	ErrInvalidAnswer  = errors.New("resposta inválida: abra as perguntas de novo")
	ErrAnswerRequired = errors.New("responda às perguntas obrigatórias")
)

// Option é uma resposta e os cargos que ela dá.
type Option struct {
	ID      string   `json:"id"`
	Text    string   `json:"text"`
	RoleIDs []string `json:"role_ids"`
}

// Question é uma pergunta: escolha única, ou várias com Multiple.
type Question struct {
	ID       string   `json:"id"`
	Text     string   `json:"text"`
	Multiple bool     `json:"multiple"`
	Required bool     `json:"required"`
	Options  []Option `json:"options"`
}

// Config é o que o dono montou.
type Config struct {
	Enabled      bool       `json:"enabled"`
	Message      string     `json:"message"`
	ChannelIDs   []string   `json:"channel_ids"`
	Rules        []string   `json:"rules"`
	Questions    []Question `json:"questions"`
	RulesVersion int        `json:"rules_version"`
	// RoleSetters: quem pôs cada cargo nas respostas (cargo → pessoa).
	RoleSetters map[string]string `json:"-"`
}

// emptyConfig: o servidor que nunca abriu a configuração.
func emptyConfig() Config {
	return Config{ChannelIDs: []string{}, Rules: []string{}, Questions: []Question{}, RulesVersion: 1, RoleSetters: map[string]string{}}
}

// empty: nenhuma parte preenchida (os canais acompanham a mensagem, não contam sozinhos).
func (c Config) empty() bool {
	return c.Message == "" && len(c.Rules) == 0 && len(c.Questions) == 0
}

// roleIDs: todos os cargos que as respostas dão, sem repetir.
func (c Config) roleIDs() []string {
	ids := []string{}
	for _, q := range c.Questions {
		for _, o := range q.Options {
			ids = appendNew(ids, o.RoleIDs...)
		}
	}
	return ids
}

// Answers: pergunta → respostas escolhidas.
type Answers map[string][]string

// Member é onde a pessoa parou (nil = não passa pelas boas-vindas).
type Member struct {
	Answers   Answers
	Completed bool
}

// Input é o que a tela de configuração manda.
type Input struct {
	Enabled    bool       `json:"enabled"`
	Message    string     `json:"message"`
	ChannelIDs []string   `json:"channel_ids"`
	Rules      []string   `json:"rules"`
	Questions  []Question `json:"questions"`
	// AskAgain: quem já tinha aceitado precisa aceitar as regras de novo.
	AskAgain bool `json:"ask_again"`
}

// AdminView é a configuração para quem gerencia o servidor.
type AdminView struct {
	Config
	// RoleProblems: os cargos que as respostas deixaram de dar, e por quê
	// (ProblemPower ou ProblemHierarchy).
	RoleProblems map[string]string `json:"role_problems"`
}

// OptionView e QuestionView: a pergunta como o membro a vê, sem os cargos.
type OptionView struct {
	ID   string `json:"id"`
	Text string `json:"text"`
}

type QuestionView struct {
	ID       string       `json:"id"`
	Text     string       `json:"text"`
	Multiple bool         `json:"multiple"`
	Required bool         `json:"required"`
	Options  []OptionView `json:"options"`
}

// View é o que o membro vê e onde ele parou.
type View struct {
	Enabled bool `json:"enabled"`
	// Show: o app abre a apresentação sozinho (falta alguma coisa).
	Show bool `json:"show"`
	// RulesPending: sem aceitar as regras, a pessoa só lê.
	RulesPending bool           `json:"rules_pending"`
	Completed    bool           `json:"completed"`
	Message      string         `json:"message"`
	ChannelIDs   []string       `json:"channel_ids"`
	Rules        []string       `json:"rules"`
	RulesVersion int            `json:"rules_version"`
	Questions    []QuestionView `json:"questions"`
	Answers      Answers        `json:"answers"`
}

func appendNew(list []string, ids ...string) []string {
	for _, id := range ids {
		if !slices.Contains(list, id) {
			list = append(list, id)
		}
	}
	return list
}
