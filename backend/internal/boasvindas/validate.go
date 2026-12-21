package boasvindas

import (
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/google/uuid"
)

// Conferência do que a tela de configuração manda, sem olhar cargos nem canais do
// servidor (isso é do roles.go e do serviço).

// normalize limpa os textos, confere os limites e devolve a configuração pronta
// para gravar. Pergunta e resposta sem id (ou com id repetido) ganham um.
func normalize(in Input) (Config, error) {
	cfg := emptyConfig()
	cfg.Enabled = in.Enabled
	cfg.Message = cleanText(in.Message)
	cfg.ChannelIDs = appendNew(cfg.ChannelIDs, in.ChannelIDs...)
	if utf8.RuneCountInString(cfg.Message) > MaxMessage {
		return cfg, ErrTooLong
	}
	if len(cfg.ChannelIDs) > MaxChannels || len(in.Rules) > MaxRules || len(in.Questions) > MaxQuestions {
		return cfg, ErrTooMany
	}
	for _, raw := range in.Rules {
		rule, err := requiredText(raw, MaxRule)
		if err != nil {
			return cfg, err
		}
		cfg.Rules = append(cfg.Rules, rule)
	}
	ids := idKeeper{}
	for _, raw := range in.Questions {
		q, err := normalizeQuestion(raw, ids)
		if err != nil {
			return cfg, err
		}
		cfg.Questions = append(cfg.Questions, q)
	}
	if cfg.Enabled && cfg.empty() {
		return cfg, ErrEmpty
	}
	return cfg, nil
}

func normalizeQuestion(raw Question, ids idKeeper) (Question, error) {
	text, err := requiredText(raw.Text, MaxQuestion)
	if err != nil {
		return raw, err
	}
	if len(raw.Options) == 0 {
		return raw, ErrNoOptions
	}
	if len(raw.Options) > MaxOptions {
		return raw, ErrTooMany
	}
	q := Question{ID: ids.keep(raw.ID), Text: text, Multiple: raw.Multiple, Required: raw.Required}
	for _, o := range raw.Options {
		text, err := requiredText(o.Text, MaxOption)
		if err != nil {
			return raw, err
		}
		roles := appendNew([]string{}, o.RoleIDs...)
		if len(roles) > MaxRolesPerOption {
			return raw, ErrTooMany
		}
		q.Options = append(q.Options, Option{ID: ids.keep(o.ID), Text: text, RoleIDs: roles})
	}
	return q, nil
}

// idKeeper: os ids já usados nesta configuração.
type idKeeper map[string]bool

// keep mantém o id que a tela mandou (as respostas guardadas apontam para ele) ou
// cria um, se ele não serve.
func (k idKeeper) keep(id string) string {
	if uuid.Validate(id) != nil || k[id] {
		id = uuid.NewString()
	}
	k[id] = true
	return id
}

func requiredText(raw string, max int) (string, error) {
	text := cleanText(raw)
	if text == "" || utf8.RuneCountInString(text) > max {
		return "", ErrTooLong
	}
	return text, nil
}

// cleanText tira espaços das pontas e caracteres de controle (menos a quebra de linha).
func cleanText(raw string) string {
	return strings.TrimSpace(strings.Map(func(r rune) rune {
		if r != '\n' && unicode.IsControl(r) {
			return -1
		}
		return r
	}, raw))
}
