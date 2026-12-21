package boasvindas

import "gin-quickstart/backend/internal/permission"

// emptyView: servidor sem boas-vindas. As listas vão vazias, nunca nulas.
func emptyView() View {
	return View{Completed: true, ChannelIDs: []string{}, Rules: []string{}, Questions: []QuestionView{}, Answers: Answers{}}
}

// viewOf monta o que o membro vê: só os canais que ele enxerga, e as perguntas sem
// os cargos. Sem linha própria (membro antigo), nada abre sozinho.
func viewOf(cfg Config, member *Member, snap *permission.Snapshot, userID string) View {
	v := emptyView()
	v.Enabled = true
	v.Message, v.Rules, v.RulesVersion = cfg.Message, cfg.Rules, cfg.RulesVersion
	v.ChannelIDs = keepChannels(cfg.ChannelIDs, func(id string) bool { return snap.CanView(id, userID) })
	for _, q := range cfg.Questions {
		v.Questions = append(v.Questions, questionView(q))
	}
	if member == nil {
		return v
	}
	v.Completed = member.Completed
	v.RulesPending = snap.RulesPending(userID)
	v.Show = v.RulesPending || !v.Completed && hasMore(cfg)
	// Respostas de perguntas que saíram não voltam para a tela.
	v.Answers = knownAnswers(cfg, member.Answers)
	return v
}

// hasMore: sem contar o aceite, ainda há o que mostrar a quem não terminou. O dono
// pode ter tirado as perguntas depois que a pessoa aceitou as regras.
func hasMore(cfg Config) bool {
	return len(cfg.Questions) > 0 || cfg.Message != "" && len(cfg.Rules) == 0
}

func questionView(q Question) QuestionView {
	v := QuestionView{ID: q.ID, Text: q.Text, Multiple: q.Multiple, Required: q.Required, Options: []OptionView{}}
	for _, o := range q.Options {
		v.Options = append(v.Options, OptionView{ID: o.ID, Text: o.Text})
	}
	return v
}

// knownAnswers: as respostas guardadas que ainda existem nas perguntas de agora.
func knownAnswers(cfg Config, saved Answers) Answers {
	out := Answers{}
	for _, q := range cfg.Questions {
		for _, id := range saved[q.ID] {
			if q.offers([]string{id}) {
				out[q.ID] = append(out[q.ID], id)
			}
		}
		if !q.Multiple && len(out[q.ID]) > 1 {
			out[q.ID] = out[q.ID][:1]
		}
	}
	return out
}
