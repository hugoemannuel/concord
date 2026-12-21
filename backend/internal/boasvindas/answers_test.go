package boasvindas

import (
	"errors"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/permission"
)

// guia: uma pergunta obrigatória de escolha única e uma opcional de várias.
func guia() Config {
	cfg := emptyConfig()
	cfg.Enabled = true
	cfg.Questions = []Question{
		{ID: "jogo", Required: true, Options: []Option{{ID: "lol", RoleIDs: []string{"jogador"}}, {ID: "nada"}}},
		{ID: "avisos", Multiple: true, Options: []Option{{ID: "lives", RoleIDs: []string{"ouvinte"}}, {ID: "festas", RoleIDs: []string{"alto"}}}},
	}
	cfg.RoleSetters = map[string]string{"jogador": "gil", "ouvinte": "gil", "alto": "dono"}
	return cfg
}

func TestCheckAnswers(t *testing.T) {
	cases := []struct {
		name string
		in   Answers
		done bool
		want error
	}{
		{"completa", Answers{"jogo": {"lol"}, "avisos": {"lives", "festas"}}, true, nil},
		{"opcional em branco", Answers{"jogo": {"nada"}}, true, nil},
		{"obrigatória em branco no fim", Answers{"avisos": {"lives"}}, true, ErrAnswerRequired},
		{"obrigatória em branco no meio do caminho", Answers{"avisos": {"lives"}}, false, nil},
		{"duas respostas na escolha única", Answers{"jogo": {"lol", "nada"}}, true, ErrInvalidAnswer},
		{"a mesma resposta duas vezes é uma só", Answers{"jogo": {"lol", "lol"}}, true, nil},
		{"resposta de outra pergunta", Answers{"jogo": {"lives"}}, true, ErrInvalidAnswer},
		{"pergunta que não existe mais é ignorada", Answers{"jogo": {"lol"}, "velha": {"x"}}, true, nil},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := checkAnswers(guia(), tc.in, tc.done)
			if !errors.Is(err, tc.want) {
				t.Fatalf("checkAnswers = %v, quer %v", err, tc.want)
			}
			if _, ok := got["velha"]; ok {
				t.Error("guardou resposta de pergunta que não existe")
			}
		})
	}
}

func TestRolesFor(t *testing.T) {
	cases := []struct {
		name        string
		answers     Answers
		change      func(*permission.Snapshot)
		grant, drop []string
	}{
		{"dá os escolhidos e tira os outros", Answers{"jogo": {"lol"}, "avisos": {"lives"}}, nil, []string{"jogador", "ouvinte"}, []string{"alto"}},
		{"sem respostas, tira todos", Answers{}, nil, []string{}, []string{"jogador", "ouvinte", "alto"}},
		{"cargo que ganhou moderação depois não é dado (nem tirado de quem o escolheu)", Answers{"jogo": {"lol"}},
			func(s *permission.Snapshot) { s.WithRole("jogador", 1, permission.KickMembers) }, []string{}, []string{"ouvinte", "alto"}},
		{"quem pôs o cargo perdeu o posto", Answers{"jogo": {"lol"}, "avisos": {"festas"}},
			func(s *permission.Snapshot) { s.WithMember("gil") }, []string{"alto"}, []string{"ouvinte"}},
		{"cargo apagado", Answers{"jogo": {"lol"}},
			func(s *permission.Snapshot) { delete(s.Roles, "jogador") }, []string{}, []string{"ouvinte", "alto"}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			snap := turma()
			if tc.change != nil {
				tc.change(snap)
			}
			got := rolesFor(guia(), tc.answers, rules(snap))
			if !slices.Equal(got.grant, tc.grant) || !slices.Equal(got.drop, tc.drop) {
				t.Errorf("rolesFor = %+v, quer dar %v e tirar %v", got, tc.grant, tc.drop)
			}
		})
	}
}

func TestViewOf(t *testing.T) {
	cfg := guia()
	cfg.Rules, cfg.ChannelIDs = []string{"Respeito"}, []string{"geral", "sumiu"}
	snap := turma().WithUnaccepted("ana")

	v := viewOf(cfg, nil, turma(), "ana")
	if v.Show || v.RulesPending || !v.Completed || !v.Enabled || len(v.Questions) != 2 {
		t.Errorf("membro antigo não é incomodado, mas pode abrir: %+v", v)
	}
	v = viewOf(cfg, &Member{Answers: Answers{"jogo": {"lol", "apagada"}, "velha": {"x"}}}, snap, "ana")
	if !v.Show || !v.RulesPending || v.Completed {
		t.Errorf("quem acabou de entrar: %+v", v)
	}
	if !slices.Equal(v.ChannelIDs, []string{"geral"}) || len(v.Answers) != 1 || !slices.Equal(v.Answers["jogo"], []string{"lol"}) {
		t.Errorf("canais %v, respostas %v", v.ChannelIDs, v.Answers)
	}
	noQuestions := cfg
	noQuestions.Questions = nil
	if v = viewOf(noQuestions, &Member{}, turma(), "ana"); v.Show {
		t.Errorf("aceitou e o dono tirou as perguntas, nada a mostrar: %+v", v)
	}
	v = viewOf(cfg, &Member{Completed: true}, snap, "ana")
	if !v.Show || !v.Completed {
		t.Errorf("novo aceite pedido abre de novo: %+v", v)
	}
	if v = viewOf(cfg, &Member{Completed: true}, turma(), "ana"); v.Show {
		t.Errorf("tudo feito: %+v", v)
	}
}
