package salinhasemjogo

import (
	"fmt"
	"strings"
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

// Posts nos canais (aprovados no canvas da v2). O link no fim vira o cartão da
// partida no app.

func kindPhrase(m Match) string {
	if m.Kind == KindDuelo {
		return "lançou um desafio de"
	}
	return "abriu vagas de"
}

// teamCallText: o post com @all no servidor de quem publicou.
func teamCallText(m Match, creatorName, link string) string {
	return fmt.Sprintf("@all %s %s **%s** para %s. Quem vai jogar confirma aqui.\n%s",
		creatorName, kindPhrase(m), m.Game, when(m.StartsAt), link)
}

// serverOnlyCallText mantém o aviso no canal sem notificar todo o servidor.
func serverOnlyCallText(m Match, creatorName, link string) string {
	return strings.TrimPrefix(teamCallText(m, creatorName, link), "@all ")
}

// invitationText: o convite nos outros servidores participantes (sem @all).
func invitationText(m Match, serverName, link string) string {
	if m.Kind == KindDuelo {
		return fmt.Sprintf("%s desafiou servidores para uma partida de **%s**, %s.\n%s", serverName, m.Game, when(m.StartsAt), link)
	}
	return fmt.Sprintf("%s procura gente para **%s**, %s.\n%s", serverName, m.Game, when(m.StartsAt), link)
}

// acceptedCallText: o post com @all no servidor que aceitou o desafio.
func acceptedCallText(m Match, acceptorName, challengedBy, link string) string {
	return fmt.Sprintf("@all %s aceitou o desafio de %s: **%s**, %s. Quem vai jogar confirma aqui.\n%s",
		acceptorName, challengedBy, m.Game, when(m.StartsAt), link)
}

// Avisos na tela (salinhas:notice) e na DM.

func seatTakenNotice(m Match, name string) string {
	if m.Kind == KindDuelo {
		return fmt.Sprintf("%s entrou no time de %s.", name, m.Game)
	}
	return fmt.Sprintf("%s pegou uma vaga na sua partida de %s.", name, m.Game)
}

func acceptedNotice(m Match, challengerName string) string {
	return fmt.Sprintf("%s aceitou o desafio de %s.", challengerName, m.Game)
}

func reminderNotice(m Match) string {
	return fmt.Sprintf("%s começa em 10 minutos. A call já está aberta.", m.Game)
}

func reminderText(m Match, channelName, serverName, link string) string {
	return fmt.Sprintf("**%s** começa em 10 minutos. A call %s da %s já está aberta.\n\n%s", m.Game, channelName, serverName, link)
}

func kickedText(m Match, serverName string) string {
	return fmt.Sprintf("A %s tirou você do time de **%s** de %s. Seu acesso à call foi encerrado.", serverName, m.Game, when(m.StartsAt))
}
