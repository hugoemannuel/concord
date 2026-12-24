package richmessage

import (
	"regexp"
	"strconv"
	"time"
)

// discordTime é a marca de data do Discord, <t:1766512800:F>, que o app dele troca
// pela hora de quem lê. Serviços como o Uptime Kuma a mandam nos campos.
var discordTime = regexp.MustCompile(`<t:(-?\d{1,12})(?::[tTdDfFR])?>`)

// brasilia: o Brasil não tem mais horário de verão, então o fuso é fixo.
var brasilia = time.FixedZone("BRT", -3*60*60)

// readableTimes troca a marca de data do Discord pela data escrita, no horário de
// Brasília.
func readableTimes(s string) string {
	return discordTime.ReplaceAllStringFunc(s, func(mark string) string {
		unix, err := strconv.ParseInt(discordTime.FindStringSubmatch(mark)[1], 10, 64)
		if err != nil {
			return mark
		}
		return time.Unix(unix, 0).In(brasilia).Format("02/01/2006 15:04")
	})
}
