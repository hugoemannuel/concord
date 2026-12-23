package festa

import (
	"log"
	"time"
	_ "time/tzdata" // fuso de Brasília também no Windows e em contêineres sem tzdata
)

// brasilia: o dia da festa é o de Brasília, para todo mundo ver junto.
var brasilia = saoPaulo()

func saoPaulo() *time.Location {
	loc, err := time.LoadLocation("America/Sao_Paulo")
	if err != nil {
		log.Printf("[festa] fuso America/Sao_Paulo indisponível, usando UTC-3: %v", err)
		return time.FixedZone("BRT", -3*60*60)
	}
	return loc
}

// calendar: as festas, na ordem. Outra edição é uma linha nova, com id novo.
var calendar = []Festa{
	wholeDay("natal-2026", KindNatal, 2026, time.December, 25),
	wholeDay("ano-novo-2027", KindAnoNovo, 2027, time.January, 1),
}

// wholeDay: o dia inteiro em Brasília, da meia-noite à meia-noite seguinte.
func wholeDay(id, kind string, year int, month time.Month, day int) Festa {
	return Festa{
		ID:     id,
		Kind:   kind,
		Starts: time.Date(year, month, day, 0, 0, 0, 0, brasilia),
		Ends:   time.Date(year, month, day+1, 0, 0, 0, 0, brasilia),
	}
}

// upcoming: as que estão acontecendo ou começam em até ahead.
func upcoming(list []Festa, now time.Time) []Festa {
	var out []Festa
	for _, f := range list {
		if now.Before(f.Ends) && !now.Add(ahead).Before(f.Starts) {
			out = append(out, f)
		}
	}
	return out
}

func find(list []Festa, id string) (Festa, bool) {
	for _, f := range list {
		if f.ID == id {
			return f, true
		}
	}
	return Festa{}, false
}

// canBeSeen: de lead antes do começo até o fim.
func (f Festa) canBeSeen(now time.Time) bool {
	return !now.Before(f.Starts.Add(-lead)) && now.Before(f.Ends)
}
