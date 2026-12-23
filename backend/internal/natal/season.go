package natal

import (
	"log"
	"time"
	_ "time/tzdata" // fuso de Brasília também no Windows e em contêineres sem tzdata

	"gin-quickstart/backend/internal/badge"
)

// brasilia: o fuso da temporada e do dia de Natal.
var brasilia = saoPaulo()

// A temporada é a da camada do tema: de 01/12/2026 até 05/01/2027 23:59
// (seasonEnd é exclusivo; o badge fecha na mesma hora, por isso mora lá).
var (
	seasonStart = time.Date(2026, 12, 1, 0, 0, 0, 0, brasilia)
	seasonEnd   = badge.PresentesFim
)

// saoPaulo: America/Sao_Paulo (UTC-3 fixo se o tzdata faltar), como o
// internal/xpevent.
func saoPaulo() *time.Location {
	loc, err := time.LoadLocation("America/Sao_Paulo")
	if err != nil {
		log.Printf("[natal] fuso America/Sao_Paulo indisponível, usando UTC-3: %v", err)
		return time.FixedZone("BRT", -3*60*60)
	}
	return loc
}

// InSeason: a temporada está aberta neste instante? (também abre o pacote de
// figurinhas de Natal, internal/stickerpack).
func InSeason(now time.Time) bool {
	return !now.Before(seasonStart) && now.Before(seasonEnd)
}

// isChristmas: hoje é 25/12 em Brasília (dia do bônus de XP).
func isChristmas(now time.Time) bool {
	t := now.In(brasilia)
	return t.Month() == time.December && t.Day() == 25
}
