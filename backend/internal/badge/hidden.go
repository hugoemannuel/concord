package badge

import "time"

// Badges ocultos: quantos badges a pessoa ainda não tem e ainda pode
// conseguir. Só o número sai na API (como as conquistas secretas da Steam);
// nome, chave e limite de cada um continuam escondidos até a conquista.

// PresentesFim: o fim da temporada dos presentes de Natal (a mesma do
// internal/natal, que lê daqui). Depois dela quem não tem o badge Presentes
// de Natal não consegue mais.
var PresentesFim = time.Date(2027, 1, 6, 0, 0, 0, 0, time.FixedZone("BRT", -3*60*60))

// clock: o relógio do closedFor (os testes trocam).
var clock = time.Now

// closedFor: categorias que quem não tem não consegue mais ter. Caçador de
// bugs (concedido pela equipe, mas qualquer um pode reportar) e Primeira
// mensagem (exclusiva, mas qualquer um pode ser a primeira) seguem abertos.
func closedFor(key string, s Stats) bool {
	switch key {
	case "criador": // só dos devs
		return true
	case "batismo": // só uma pessoa (quem sugeriu o nome vencedor): não vale contar para todos
		return true
	case "coracao": // só 10 pessoas, de uma campanha só
		return true
	case "fundador": // Pioneiro: quem entrou depois do corte nunca terá
		return !isFounder(s.CreatedAt)
	case "top10": // as 10 vagas acabaram
		return s.Top10Full
	case "presentes": // só na temporada de Natal
		return !clock().Before(PresentesFim)
	}
	return false
}

// HiddenRemaining conta as categorias que a pessoa ainda não tem (earned são
// as que ela tem) e ainda pode conseguir.
func HiddenRemaining(s Stats, earned []Badge) int {
	have := make(map[string]bool, len(earned))
	for _, b := range earned {
		have[b.Category] = true
	}
	n := 0
	for _, c := range Catalog {
		if !have[c.Key] && !closedFor(c.Key, s) {
			n++
		}
	}
	return n
}
