package alert

import (
	"context"
	"fmt"
	"strings"
	"time"

	"gin-quickstart/backend/internal/apperrors"
)

// Pico de erro (#erros): um grupo de erro atingindo várias pessoas diferentes
// em 15 min (app_error_occurrences, por pessoa com conta). O limite acompanha
// quantas estão conectadas (api_metrics.ws_open): aviso em 5% delas e pelo menos
// 5; crítico em 15% e pelo menos 8. Com os números fixos de quando eram 15
// pessoas, um erro antigo do overlay disparou 12 vezes em 3 dias com 42 a 179
// conectadas, 3 delas com @all. Normaliza depois de 30 min abaixo. Panic do
// backend sem conta não conta pessoas (sai em api_panics).
const (
	spikePeople        = 5
	spikeShare         = 0.05
	spikeCritical      = 8
	spikeCriticalShare = 0.15
	spikeWindow        = 15 * time.Minute
	spikeClearFor      = 30 * time.Minute
)

type impactSource interface {
	AffectedByGroup(ctx context.Context, from, to time.Time) ([]apperrors.GroupImpact, error)
}

func errorSpikeRule(src impactSource, api apiSource) Rule {
	return Rule{
		ID: "error_spike", Title: "Pico de erro", Channel: ChannelErrors, Tab: "erros",
		Hold: Hold{Clear: spikeClearFor},
		Check: func(ctx context.Context, now time.Time) (Reading, error) {
			groups, err := src.AffectedByGroup(ctx, now.Add(-spikeWindow), now)
			if err != nil {
				return Reading{Level: LevelUnknown}, err
			}
			if len(groups) == 0 || groups[0].Users < spikePeople {
				return Reading{Level: LevelOK}, nil
			}
			g := groups[0]
			level, limit := spikeLevel(g.Users, connected(ctx, api, now))
			if level == LevelOK {
				return Reading{Level: LevelOK}, nil
			}
			return Reading{Level: level, Text: fmt.Sprintf(
				"o erro %q (%s) atingiu %d pessoas em 15 min (limite %d): algo quebrou para muita gente; veja a aba Erros e, se veio com a última versão, reverta",
				short(errorLine(g.Kind, g.Message)), sourceLabel(g.Source), g.Users, limit)}, nil
		},
	}
}

// spikeLevel: a gravidade e o limite que users pessoas passaram, com online conectadas.
func spikeLevel(users, online int) (Level, int) {
	if limit := limitFor(spikeCritical, spikeCriticalShare, online); users >= limit {
		return LevelCritical, limit
	}
	if limit := limitFor(spikePeople, spikeShare, online); users >= limit {
		return LevelWarning, limit
	}
	return LevelOK, 0
}

// connected: quantas conexões do app estão abertas (0 sem dado: valem os mínimos).
func connected(ctx context.Context, api apiSource, now time.Time) int {
	m, err := freshAPI(ctx, api, now)
	if err != nil || m == nil {
		return 0
	}
	return m.WSOpen
}

// sourceLabel: de onde veio o erro, em palavras.
func sourceLabel(source string) string {
	switch source {
	case apperrors.SourceRenderer:
		return "app"
	case apperrors.SourceMain:
		return "Electron (main)"
	case apperrors.SourceMobile:
		return "Android"
	case apperrors.SourceBackend:
		return "backend"
	}
	return source
}

// errorLine: "TypeError: x is undefined" (sem repetir o tipo que já está na mensagem).
func errorLine(kind, message string) string {
	if kind == "" || strings.HasPrefix(message, kind) {
		return message
	}
	return kind + ": " + message
}

// short: no máximo errorTextMax letras, com "…".
func short(s string) string {
	return shortN(s, errorTextMax)
}
