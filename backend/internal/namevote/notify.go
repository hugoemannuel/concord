package namevote

import (
	"fmt"
	"sort"
	"strings"
)

const podiumSize = 3

// ranked: as opções da mais votada para a menos; empate em ordem alfabética.
func ranked(options []Option) []Option {
	out := append([]Option(nil), options...)
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].Votes != out[j].Votes {
			return out[i].Votes > out[j].Votes
		}
		return strings.ToLower(out[i].Name) < strings.ToLower(out[j].Name)
	})
	return out
}

// leaders: as primeiras opções com o mesmo número de votos da primeira.
func leaders(r []Option) []Option {
	n := 1
	for n < len(r) && r[n].Votes == r[0].Votes {
		n++
	}
	return r[:n]
}

// podium: até 3 posições; empatados dividem a posição (1º, 1º, 3º).
func podium(r []Option) string {
	parts := []string{}
	pos := 0
	for i, o := range r {
		if i == podiumSize {
			break
		}
		if i == 0 || o.Votes != r[i-1].Votes {
			pos = i + 1
		}
		parts = append(parts, fmt.Sprintf("%dº %s (%d)", pos, o.Name, o.Votes))
	}
	return "Pódio: " + strings.Join(parts, " · ")
}

func names(options []Option) string {
	list := make([]string, len(options))
	for i, o := range options {
		list[i] = o.Name
	}
	if len(list) == 1 {
		return list[0]
	}
	return strings.Join(list[:len(list)-1], ", ") + " e " + list[len(list)-1]
}

func headline(top []Option, total int) string {
	if len(top) > 1 {
		return fmt.Sprintf("**A votação do nome terminou empatada** entre %s, com %d votos cada.", names(top), top[0].Votes)
	}
	pct := top[0].Votes * 100 / total
	if rem := top[0].Votes * 100 % total; rem*2 >= total {
		pct++
	}
	return fmt.Sprintf("**A votação do nome terminou.** O mais votado pela galera foi **%s**, com %d de %d votos (%d%%).",
		top[0].Name, top[0].Votes, total, pct)
}

// resultMessage é a DM do Salinha Bot ao time tech quando a votação fecha.
func resultMessage(t Tally) string {
	if t.Total == 0 {
		return "**A votação do nome terminou** sem votos."
	}
	r := ranked(t.Options)
	return headline(leaders(r), t.Total) + "\n" + podium(r) + "\n" +
		fmt.Sprintf("%d pessoas votaram e %d nomes foram sugeridos. Hora de preparar o lançamento oficial com o nome novo.",
			t.Total, len(t.Options))
}
