package alert

import (
	"context"
	"fmt"
	"regexp"
	"time"
)

// A live que não começa, o motor novo caindo e a live muito lenta (ADR 0136), em
// #qualidade. Tudo é aviso: a voz segue, e servidor fora do ar já é crítico em outra regra.
//
// Os limites vêm do público real, quem transmite pelo app no Windows de 22 a 26/12/2026: em
// 24 h, 16 pessoas em média (máximo 30); em 2 h, 2,8 (11); em 15 min, 1,2 (7). As janelas
// curtas das regras da voz quase nunca juntariam gente bastante aqui.
const (
	// Em 14 dias só 5 pessoas falharam ao começar: 2 no mesmo dia já é raro.
	startWindow = 24 * time.Hour
	startPeople = 2
	// A mesma pessoa tentando sem parar (em 24/12, uma falhou 18 vezes seguidas).
	stuckWindow = time.Hour
	stuckTimes  = 5

	// 3 de 16 pessoas é quase uma em cada cinco; os 10% só pesam com mais de 30.
	engineWindow   = 24 * time.Hour
	engineBaseline = 7 * 24 * time.Hour
	enginePeople   = 3
	engineShare    = 0.10
	// engineTimes: quantas vezes a fração da semana anterior; engineBaselinePeople: abaixo disso
	// (menos que um dia comum) a semana não diz o que é normal: a versão acabou de sair.
	engineTimes = 2.0
	// engineRefresh: a conta lê as amostras da semana inteira (0,5 s de três
	// processos do banco em 31/12/2026, crescendo) e a janela é de um dia: não
	// precisa ser refeita a cada minuto.
	engineRefresh        = 15 * time.Minute
	engineBaselinePeople = 10

	// 6 leituras de 20 s = 2 min medidos. 0,45 e não 0,5: 60 → 30 fps é o controle de
	// qualidade trabalhando, não um defeito. Os 25% só pesam com mais de 8 pessoas em 2 h.
	slowWindow  = 2 * time.Hour
	slowSamples = 6
	slowRatio   = 0.45
	slowPeople  = 2
	slowShare   = 0.25

	// freshCase: numa janela de 24 h a conta segue acima do limite horas depois de o problema
	// acabar. Sem caso novo nesse tempo a regra dá "ok": o lembrete (remindEvery) só sai se
	// alguém falhou depois da última mensagem.
	freshCase = remindEvery
)

type liveHealthSource interface {
	LiveStartFailures(ctx context.Context, since time.Time) (StartFailures, error)
	EngineFalls(ctx context.Context, from, to time.Time) (EngineFalls, error)
	SlowLives(ctx context.Context, since time.Time, minSamples int, slowRatio float64) (SlowLives, error)
}

func liveStartFailuresRule(src liveHealthSource) Rule {
	return Rule{
		ID: "live_start_failures", Title: "Live sem começar", Channel: ChannelQuality, Tab: "eventos",
		Hold: Hold{Clear: 10 * time.Minute},
		Check: func(ctx context.Context, now time.Time) (Reading, error) {
			day, err := src.LiveStartFailures(ctx, now.Add(-startWindow))
			if err != nil {
				return quiet(err)
			}
			if day.People < startPeople {
				return stuckPerson(ctx, src, now)
			}
			fresh, err := src.LiveStartFailures(ctx, now.Add(-freshCase))
			if err != nil || fresh.People == 0 {
				return quiet(err)
			}
			return Reading{Level: LevelWarning, Text: fmt.Sprintf("%d pessoas não conseguiram começar uma live em 24 h (limite %d); motivo mais comum: %s; veja a aba Eventos",
				day.People, startPeople, technical(day.Reason))}, nil
		},
	}
}

// stuckPerson: uma pessoa só, falhando de novo e de novo.
func stuckPerson(ctx context.Context, src liveHealthSource, now time.Time) (Reading, error) {
	hour, err := src.LiveStartFailures(ctx, now.Add(-stuckWindow))
	if err != nil || hour.Most < stuckTimes {
		return quiet(err)
	}
	return Reading{Level: LevelWarning, Text: fmt.Sprintf("a mesma pessoa não conseguiu começar uma live %d vezes em 1 h (limite %d); motivo mais comum: %s; veja a aba Eventos",
		hour.Most, stuckTimes, technical(hour.Reason))}, nil
}

func liveEngineRule(src liveHealthSource) Rule {
	return Rule{
		ID: "live_engine", Title: "Motor da live caindo", Channel: ChannelQuality, Tab: "motor",
		Hold: Hold{Clear: 30 * time.Minute},
		Check: cached(engineRefresh, func(ctx context.Context, now time.Time) (Reading, error) {
			from := now.Add(-engineWindow)
			falls, err := src.EngineFalls(ctx, from, now)
			if err != nil || falls.Fell < enginePeople || share(falls.Fell, falls.Tried) < engineShare {
				return quiet(err)
			}
			fresh, err := src.EngineFalls(ctx, now.Add(-freshCase), now)
			if err != nil || fresh.Fell == 0 {
				return quiet(err)
			}
			// A semana anterior acaba onde a janela de agora começa.
			week, err := src.EngineFalls(ctx, from.Add(-engineBaseline), from)
			if err != nil || usualFalls(falls, week) {
				return quiet(err)
			}
			return Reading{Level: LevelWarning, Text: fmt.Sprintf("motor nativo da live caiu para o Chromium com %d de %d pessoas em 24 h (limite %d pessoas, %.0f%% e o dobro da semana anterior); motivo mais comum: %s, versão %s; veja a aba Motor da live",
				falls.Fell, falls.Tried, enginePeople, engineShare*100, technical(falls.Reason), technical(falls.Version))}, nil
		}),
	}
}

// usualFalls: cai menos gente que o dobro da semana, e a semana tem gente bastante para dizer isso.
func usualFalls(now, week EngineFalls) bool {
	return week.Tried >= engineBaselinePeople && share(now.Fell, now.Tried) < engineTimes*share(week.Fell, week.Tried)
}

func slowLivesRule(src liveHealthSource) Rule {
	return Rule{
		ID: "live_slow", Title: "Lives muito abaixo do fps escolhido", Channel: ChannelQuality, Tab: "motor",
		Hold: Hold{Warning: 10 * time.Minute, Clear: 20 * time.Minute},
		Check: func(ctx context.Context, now time.Time) (Reading, error) {
			lives, err := src.SlowLives(ctx, now.Add(-slowWindow), slowSamples, slowRatio)
			if err != nil || lives.Slow < slowPeople || share(lives.Slow, lives.Measured) < slowShare {
				return quiet(err)
			}
			return Reading{Level: LevelWarning, Text: fmt.Sprintf("%d de %d pessoas transmitindo com menos da metade do fps escolhido em 2 h, sem contar tela parada (limite %d pessoas e %.0f%%); veja a aba Motor da live",
				lives.Slow, lives.Measured, slowPeople, slowShare*100)}, nil
		},
	}
}

// quiet: nada a avisar, ou sem dado quando a leitura falhou.
func quiet(err error) (Reading, error) {
	if err != nil {
		return Reading{Level: LevelUnknown}, err
	}
	return Reading{Level: LevelOK}, nil
}

func share(part, whole int) float64 {
	if whole == 0 {
		return 0
	}
	return float64(part) / float64(whole)
}

var technicalName = regexp.MustCompile(`^[\p{L}\d_.-]{1,40}( · [\p{L}\d_.-]{1,40})?$`)

// technical: motivo e versão são o que o app mandou. Texto que não é um nome técnico (telemetria
// forjada) não vai para o canal.
func technical(name string) string {
	if technicalName.MatchString(name) {
		return name
	}
	return "outro"
}
