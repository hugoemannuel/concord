package alert

import (
	"context"
	"fmt"
	"math"
	"time"
)

// Falhas de voz de várias pessoas ao mesmo tempo (live_events, ADR 0032):
// costuma ser configuração do servidor (LIVEKIT_NODE_IP, firewall, LiveKit
// reiniciado), não a rede de alguém. Em #qualidade: não conectar é crítico
// (ninguém entra na call); reconectar é aviso (a voz já voltou sozinha).
//
// O limite é o maior entre um número de pessoas e uma fração de quem está em call:
// em 31/12/2026 eram 76 pessoas, e 4 reconectando é a internet delas, não o servidor.
const (
	callFailWindow  = 5 * time.Minute
	callFailPeople  = 3
	reconnectWindow = 3 * time.Minute
	reconnectPeople = 4
	callShare       = 0.10
	// callClearFor: a janela precisa ficar abaixo do limite por isso antes de normalizar.
	callClearFor = 10 * time.Minute

	// O app grava o detalhe do conexao_falhou como "<etapa>: <motivo>"
	// (features/observability/lib/telemetryConnection.ts).
	mediaStepPrefix = "entrando (mídia)"
)

type eventSource interface {
	PeopleWithEvent(ctx context.Context, eventType, detailPrefix string, since time.Time) (int, error)
	// PeoplePresent: quantas pessoas diferentes estavam em sessões desse tipo desde since.
	PeoplePresent(ctx context.Context, kind string, since time.Time) (int, error)
}

func callFailuresRule(src eventSource) Rule {
	return Rule{
		ID: "call_failures", Title: "Voz sem conectar", Channel: ChannelQuality, Tab: "chamadas",
		Hold: Hold{Clear: callClearFor},
		Check: crowdCheck(src, crowd{event: "conexao_falhou", prefix: mediaStepPrefix, window: callFailWindow,
			people: callFailPeople, kind: "call", share: callShare}, LevelCritical,
			"%d pessoas não conseguiram conectar a voz na etapa de mídia em 5 min (limite %d); costuma ser o servidor: LiveKit, LIVEKIT_NODE_IP ou firewall"),
	}
}

func callReconnectsRule(src eventSource) Rule {
	return Rule{
		ID: "call_reconnects", Title: "Voz reconectando em massa", Channel: ChannelQuality, Tab: "chamadas",
		Hold: Hold{Clear: callClearFor},
		Check: crowdCheck(src, crowd{event: "reconectou", window: reconnectWindow,
			people: reconnectPeople, kind: "call", share: callShare}, LevelWarning,
			"%d pessoas com a voz caindo e voltando em 3 min (limite %d); costuma ser o LiveKit reiniciando ou a rede da VPS"),
	}
}

// crowd: gente bastante com o mesmo evento, para o tanto de gente que havia.
type crowd struct {
	event, prefix string
	window        time.Duration
	// people: o mínimo de pessoas; share: a fração de quem estava em sessões de kind.
	people int
	kind   string
	share  float64
}

// limitFor: quantas pessoas são "em massa" com present presentes.
func limitFor(people int, share float64, present int) int {
	return max(people, int(math.Ceil(share*float64(present))))
}

func crowdCheck(src eventSource, cr crowd, level Level, format string) func(context.Context, time.Time) (Reading, error) {
	return func(ctx context.Context, now time.Time) (Reading, error) {
		since := now.Add(-cr.window)
		n, err := src.PeopleWithEvent(ctx, cr.event, cr.prefix, since)
		if err != nil || n < cr.people {
			return quiet(err)
		}
		present, err := src.PeoplePresent(ctx, cr.kind, since)
		if err != nil {
			return quiet(err)
		}
		limit := limitFor(cr.people, cr.share, present)
		if n < limit {
			return Reading{Level: LevelOK}, nil
		}
		return Reading{Level: level, Text: fmt.Sprintf(format, n, limit)}, nil
	}
}
