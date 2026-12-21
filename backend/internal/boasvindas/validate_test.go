package boasvindas

import (
	"errors"
	"slices"
	"strings"
	"testing"

	"github.com/google/uuid"
)

func question(text string, options ...string) Question {
	q := Question{Text: text}
	for _, o := range options {
		q.Options = append(q.Options, Option{Text: o})
	}
	return q
}

func repeat[T any](v T, n int) []T { return slices.Repeat([]T{v}, n) }

func TestNormalizeRecusa(t *testing.T) {
	long := func(n int) string { return strings.Repeat("é", n) }
	manyRoles := question("q", "a")
	for range MaxRolesPerOption + 1 {
		manyRoles.Options[0].RoleIDs = append(manyRoles.Options[0].RoleIDs, uuid.NewString())
	}
	cases := []struct {
		name string
		in   Input
		want error
	}{
		{"desligada pode ficar vazia", Input{}, nil},
		{"ligada e vazia", Input{Enabled: true}, ErrEmpty},
		{"só canais não basta", Input{Enabled: true, ChannelIDs: []string{"c"}}, ErrEmpty},
		{"mensagem no limite", Input{Enabled: true, Message: long(MaxMessage)}, nil},
		{"mensagem longa", Input{Message: long(MaxMessage + 1)}, ErrTooLong},
		{"canais demais", Input{ChannelIDs: []string{"1", "2", "3", "4", "5", "6"}}, ErrTooMany},
		{"canal repetido conta uma vez", Input{ChannelIDs: []string{"1", "2", "3", "4", "5", "5"}}, nil},
		{"16 regras", Input{Rules: repeat("r", MaxRules)}, nil},
		{"17 regras", Input{Rules: repeat("r", MaxRules+1)}, ErrTooMany},
		{"regra vazia", Input{Rules: []string{"  "}}, ErrTooLong},
		{"regra longa", Input{Rules: []string{long(MaxRule + 1)}}, ErrTooLong},
		{"6 perguntas", Input{Questions: repeat(question("q", "a"), MaxQuestions+1)}, ErrTooMany},
		{"pergunta sem texto", Input{Questions: []Question{question("", "a")}}, ErrTooLong},
		{"pergunta sem resposta", Input{Questions: []Question{question("q")}}, ErrNoOptions},
		{"11 respostas", Input{Questions: []Question{question("q", repeat("a", MaxOptions+1)...)}}, ErrTooMany},
		{"resposta sem texto", Input{Questions: []Question{question("q", " ")}}, ErrTooLong},
		{"cargos demais numa resposta", Input{Questions: []Question{manyRoles}}, ErrTooMany},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if _, err := normalize(tc.in); !errors.Is(err, tc.want) {
				t.Errorf("normalize = %v, quer %v", err, tc.want)
			}
		})
	}
}

func TestNormalizeLimpaEGuardaOsIDs(t *testing.T) {
	keep := uuid.NewString()
	first, second := question("  Joga o quê? ", "LoL\x00"), question("De onde?", "Sul")
	first.ID, second.ID = keep, keep
	second.Options[0].ID = "inventado"
	cfg, err := normalize(Input{Enabled: true, Message: " Oi\ngente\t ", Questions: []Question{first, second}})
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Message != "Oi\ngente" || cfg.Questions[0].Text != "Joga o quê?" || cfg.Questions[0].Options[0].Text != "LoL" {
		t.Errorf("textos = %q %+v", cfg.Message, cfg.Questions[0])
	}
	if cfg.Questions[0].ID != keep {
		t.Error("o id que já existia tem de ficar: as respostas guardadas apontam para ele")
	}
	if cfg.Questions[1].ID == keep || uuid.Validate(cfg.Questions[1].ID) != nil || uuid.Validate(cfg.Questions[1].Options[0].ID) != nil {
		t.Errorf("id repetido ou inválido devia ganhar um novo: %+v", cfg.Questions[1])
	}
}
