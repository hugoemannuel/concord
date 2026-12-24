package retrospectiva

import "math"

// facts é o que as regras do título olham. Slot é uma hora de um dia em que a
// pessoa apareceu (escreveu, reagiu ou esteve em call).
type facts struct {
	Days                              int
	Messages                          int
	Slots, NightSlots, MorningSlots   int
	VoiceSeconds, LiveSeconds         int64
	People, Friends                   int
	ReactionsGiven, ReactionsReceived int
}

// rule: score a partir de 1 vale; ganha a maior nota e, no empate, a primeira.
type rule struct {
	Title
	score func(f facts) float64
}

const (
	// minSlots: com menos horas que isso não dá para falar em hábito.
	minSlots = 8
	// habitShare: a parte das horas que faz de um horário um hábito.
	habitShare = 0.3
	// newcomerDays: até quantos dias de conta a pessoa é novidade.
	newcomerDays = 14
)

// volume: 1 na meta, 2 no triplo, 3 em sete vezes. Cresce devagar para um
// número enorme não esconder um hábito marcante.
func volume(value, goal float64) float64 { return math.Log2(1 + value/goal) }

// habit: a parte das horas em relação à que faz um hábito.
func habit(slots, total int) float64 {
	if total < minSlots {
		return 0
	}
	return float64(slots) / float64(total) / habitShare
}

func hours(seconds int64) float64 { return float64(seconds) / 3600 }

var rules = []rule{
	{Title{"coruja", "Coruja da madrugada", "Enquanto a cidade dormia, a sua luz continuava acesa."},
		func(f facts) float64 { return habit(f.NightSlots, f.Slots) }},
	{Title{"galo", "Primeira luz do dia", "Você chegava antes do café ficar pronto."},
		func(f facts) float64 { return habit(f.MorningSlots, f.Slots) }},
	{Title{"raposa", "Estrela da live", "Era só abrir a transmissão que a plateia aparecia."},
		func(f facts) float64 { return volume(hours(f.LiveSeconds), 8) }},
	{Title{"caracol", "Residência fixa na call", "Tem gente que entra na call. Você mora nela."},
		func(f facts) float64 { return volume(hours(f.VoiceSeconds), 25) }},
	{Title{"tagarela", "Tagarela de carteirinha", "Se o chat ficou quieto, é porque você saiu."},
		func(f facts) float64 { return volume(float64(f.Messages), 150) }},
	{Title{"polvo", "Reação em pessoa", "Nenhuma mensagem passou por você sem levar um emoji."},
		func(f facts) float64 { return volume(float64(f.ReactionsGiven), 40) }},
	{Title{"caramelo", "Xodó da Salinha", "Você escrevia e as reações vinham correndo."},
		func(f facts) float64 { return volume(float64(f.ReactionsReceived), 40) }},
	{Title{"capivara", "Figurinha carimbada", "Você se dá bem com todo mundo, e todo mundo sabe."},
		func(f facts) float64 { return volume(float64(f.People+f.Friends), 25) }},
	{Title{"novato", "Chegou chegando", "Mal entrou e a casa já tem a sua cara."},
		func(f facts) float64 {
			if f.Days <= newcomerDays {
				return 1
			}
			return 0
		}},
	{Title{"casa", "Gente da casa", "Você já sabe onde fica o interruptor."},
		func(facts) float64 { return 1 }},
}

func titleFor(f facts) Title {
	best, top := rules[len(rules)-1].Title, 0.0
	for _, r := range rules {
		if s := r.score(f); s >= 1 && s > top {
			best, top = r.Title, s
		}
	}
	return best
}
