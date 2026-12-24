package retrospectiva

import (
	"log"
	"time"
	_ "time/tzdata" // fuso de Brasília também no Windows e em contêineres sem tzdata
)

// Year: o ano contado.
const Year = 2026

const timezone = "America/Sao_Paulo"

var brasilia = saoPaulo()

var (
	yearStart = time.Date(Year, 1, 1, 0, 0, 0, 0, brasilia)
	yearEnd   = time.Date(Year+1, 1, 1, 0, 0, 0, 0, brasilia)
	// A exibição: de 28/12/2026 a 15/01/2027 23:59 (showEnd é exclusivo).
	showStart = time.Date(Year, 12, 28, 0, 0, 0, 0, brasilia)
	showEnd   = time.Date(Year+1, 1, 16, 0, 0, 0, 0, brasilia)
)

// saoPaulo: America/Sao_Paulo (UTC-3 fixo se o tzdata faltar), como o
// internal/natal.
func saoPaulo() *time.Location {
	loc, err := time.LoadLocation(timezone)
	if err != nil {
		log.Printf("[retrospectiva] fuso %s indisponível, usando UTC-3: %v", timezone, err)
		return time.FixedZone("BRT", -3*60*60)
	}
	return loc
}

// windowAt: antes de abrir, só o time vê (para conferir); depois, ninguém.
func windowAt(now time.Time, team bool) Window {
	started, ended := !now.Before(showStart), !now.Before(showEnd)
	return Window{Open: !ended && (started || team), Year: Year, Preview: team && !started}
}

// period é o trecho contado: [From, To).
type period struct{ From, To time.Time }

// periodAt: do começo do ano até agora, ou até a virada se o ano acabou.
func periodAt(now time.Time) period {
	if now.After(yearEnd) {
		now = yearEnd
	}
	return period{From: yearStart, To: now}
}

func dateOf(t time.Time) string { return t.In(brasilia).Format(time.DateOnly) }
