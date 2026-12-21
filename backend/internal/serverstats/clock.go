// Package serverstats são as estatísticas do servidor: quantas pessoas entram,
// conversam e usam cada canal, em totais por dia (docs/adr/0120). Um processo
// fecha cada dia uma vez; a tela lê só os totais.
package serverstats

import (
	"log"
	"time"
)

// closeDelay: folga depois da meia-noite para a voz do último minuto e as
// mensagens de 23:59 já estarem no banco.
const closeDelay = 5 * time.Minute

// zone: o dia é o de Brasília, como no nível do servidor e nos badges.
var zone = loadZone()

func loadZone() *time.Location {
	loc, err := time.LoadLocation("America/Sao_Paulo")
	if err != nil {
		log.Printf("[estatísticas] fuso America/Sao_Paulo indisponível, usando UTC-3: %v", err)
		return time.FixedZone("BRT", -3*60*60)
	}
	return loc
}

// dayOf é o dia de Brasília em t, como o Postgres lê um DATE (meia-noite UTC).
func dayOf(t time.Time) time.Time {
	y, m, d := t.In(zone).Date()
	return time.Date(y, m, d, 0, 0, 0, 0, time.UTC)
}

// bounds: o primeiro instante do dia e o do dia seguinte.
func bounds(day time.Time) (start, end time.Time) {
	y, m, d := day.Date()
	return time.Date(y, m, d, 0, 0, 0, 0, zone), time.Date(y, m, d+1, 0, 0, 0, 0, zone)
}

// lastClosable é o dia mais novo que já dá para fechar.
func lastClosable(now time.Time) time.Time {
	return addDays(dayOf(now.Add(-closeDelay)), -1)
}

func addDays(day time.Time, n int) time.Time { return day.AddDate(0, 0, n) }

// daysBetween: de a até b (negativo se b vem antes).
func daysBetween(a, b time.Time) int { return int(b.Sub(a).Hours() / 24) }

func latest(a, b time.Time) time.Time {
	if a.After(b) {
		return a
	}
	return b
}
