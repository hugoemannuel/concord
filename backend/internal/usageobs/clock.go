// Package usageobs mede o uso do app: quantas pessoas estão ativas, quantas
// voltam e quais funções são usadas (docs/adr/0137). Guarda só o nome da função,
// de uma lista fechada, e a contagem por pessoa e dia; o painel lê apenas totais.
package usageobs

import (
	"log"
	"time"
)

// closeDelay: folga depois da meia-noite para o último minuto do dia já estar no banco.
const closeDelay = 5 * time.Minute

// zone: o dia é o de Brasília, como nas estatísticas do servidor (ADR 0120).
var zone = loadZone()

func loadZone() *time.Location {
	loc, err := time.LoadLocation("America/Sao_Paulo")
	if err != nil {
		log.Printf("[uso] fuso America/Sao_Paulo indisponível, usando UTC-3: %v", err)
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
