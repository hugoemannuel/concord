package boasvindas

import "slices"

// As respostas de uma pessoa: conferir, e saber que cargos elas dão.

// checkAnswers confere as respostas contra as perguntas de agora e tira as de
// perguntas que não existem mais. done cobra as obrigatórias.
func checkAnswers(cfg Config, raw Answers, done bool) (Answers, error) {
	answers := Answers{}
	for _, q := range cfg.Questions {
		chosen := appendNew([]string{}, raw[q.ID]...)
		if len(chosen) > 1 && !q.Multiple || !q.offers(chosen) {
			return nil, ErrInvalidAnswer
		}
		if len(chosen) == 0 && q.Required && done {
			return nil, ErrAnswerRequired
		}
		if len(chosen) > 0 {
			answers[q.ID] = chosen
		}
	}
	return answers, nil
}

func (q Question) offers(chosen []string) bool {
	for _, id := range chosen {
		if !slices.ContainsFunc(q.Options, func(o Option) bool { return o.ID == id }) {
			return false
		}
	}
	return true
}

// chosenRoles: os cargos das respostas escolhidas.
func chosenRoles(cfg Config, answers Answers) []string {
	ids := []string{}
	for _, q := range cfg.Questions {
		for _, o := range q.Options {
			if slices.Contains(answers[q.ID], o.ID) {
				ids = appendNew(ids, o.RoleIDs...)
			}
		}
	}
	return ids
}

// roleChange: o que as respostas mudam nos cargos ganhos pelas boas-vindas.
type roleChange struct {
	// grant: a dar (os que a pessoa já tem ficam como estão).
	grant []string
	// drop: a tirar, se foi por aqui que ela ganhou. Só o que as perguntas ainda
	// oferecem: cargo de pergunta que o dono apagou fica com quem o tem.
	drop []string
}

func rolesFor(cfg Config, answers Answers, rules roleRules) roleChange {
	chosen := chosenRoles(cfg, answers)
	change := roleChange{grant: []string{}, drop: []string{}}
	for _, id := range cfg.roleIDs() {
		switch {
		case !slices.Contains(chosen, id):
			change.drop = append(change.drop, id)
		case rules.exists(id) && rules.problem(id, cfg.RoleSetters[id]) == "":
			change.grant = append(change.grant, id)
		}
	}
	return change
}
