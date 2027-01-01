package alert

import "time"

// Decodificador falhando em massa (#qualidade): o app manda decoder_software
// quando quem assiste passa a decodificar a live no processador (ADR 0032).
// É raro (a análise de 11 a 25/11/2026 achou o gargalo do decodificador em
// poucas pessoas, quase sempre a mesma placa ou o Brave); 4 pessoas
// diferentes em 10 min, e metade de quem está assistindo, apontam para algo comum
// a todas: um codec novo na ordem, uma versão do app ou um driver. Sem a metade,
// o aviso virou rotina: 20 disparos em 4 dias (até 31/12/2026), 18 deles com
// menos da metade de 10 a 29 espectadores. Aviso: a live segue, pior.
//
// As lives muito abaixo do fps escolhido e o motor caindo: rule_live_health.go.
const (
	decoderWindow = 10 * time.Minute
	decoderPeople = 4
	decoderShare  = 0.5
)

func decoderFailingRule(src eventSource) Rule {
	return Rule{
		ID: "decoder_failing", Title: "Decodificador falhando em massa", Channel: ChannelQuality, Tab: "lives",
		Hold: Hold{Clear: 15 * time.Minute},
		Check: crowdCheck(src, crowd{event: "decoder_software", window: decoderWindow, people: decoderPeople,
			kind: "assiste", share: decoderShare}, LevelWarning,
			"%d pessoas assistindo live com o vídeo caindo para o processador em 10 min (limite %d): costuma ser um codec novo na ordem, uma versão do app ou um driver; veja a aba Lives"),
	}
}
