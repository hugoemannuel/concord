package salinhasemjogo

import (
	"fmt"
	"time"
)

// MatchPath: o link da partida na DM. O app mostra um cartão com "Entrar na call"
// para ele nas mensagens do Salinha Bot.
const MatchPath = "/salinhas/"

// brasilia: sem horário de verão desde 2019; fixo evita depender do tzdata.
var brasilia = time.FixedZone("BRT", -3*60*60)

var weekdays = [...]string{"domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"}

// when: "sexta, 19/12 às 21:00", no horário de Brasília.
func when(t time.Time) string {
	l := t.In(brasilia)
	return fmt.Sprintf("%s, %02d/%02d às %02d:%02d", weekdays[l.Weekday()], l.Day(), l.Month(), l.Hour(), l.Minute())
}

// Textos aprovados (spec, seção Textos).

func confirmedText(m Match, channelName, serverName, link string) string {
	return fmt.Sprintf("Presença confirmada em **%s**, %s. O link abaixo é só seu: ele te leva à call %s da %s.\n\n%s",
		m.Game, when(m.StartsAt), channelName, serverName, link)
}

func cancelledText(m Match, serverName string) string {
	return fmt.Sprintf("A partida de **%s** de %s foi cancelada pela %s. Seu acesso à call foi encerrado.",
		m.Game, when(m.StartsAt), serverName)
}

func challengeUndoneText(m Match, serverName string) string {
	return fmt.Sprintf("A %s desfez o aceite do duelo de **%s**. Seu lugar foi liberado.", serverName, m.Game)
}
