package alert

import (
	"context"
	"fmt"
	"math"
	"time"
)

// Capacidade das lives: o pico de saída do LiveKit na semana (livekit_metrics,
// bytes_out por minuto). Na VPS de Dallas, de 28 a 31/12/2026, a CPU da máquina
// ficou em média em 56% com 30 Mbps, 67% com 48, 73% com 68 e 77% com 87 a 111:
// os 95% que travam as calls ficam perto de 130 Mbps, uns 29 espectadores de
// live ao mesmo tempo (cada um ~4,5 Mbps). Passou de 100 Mbps na semana: aviso
// para planejar mais vCPU, antes do teto. (Os números de antes, 45 e 60, eram da
// VPS antiga e deixaram o aviso aberto desde 26/12.) É planejamento: lembra a
// cada 7 dias (não a cada 6 h) e a consulta da semana roda uma vez por hora.
const (
	capacityWarnMbps   = 100
	capacityCeilMbps   = 130
	capacityViewerMbps = 4.5
	capacityWindow     = 7 * 24 * time.Hour
	capacityRefresh    = time.Hour
)

type egressSource interface {
	PeakEgress(ctx context.Context, since time.Time) (*Peak, error)
}

func capacityRule(src egressSource) Rule {
	return Rule{
		ID: "live_capacity", Title: "Capacidade das lives", Channel: ChannelInfra, Tab: "servidor",
		Remind: capacityWindow,
		Check: cached(capacityRefresh, func(ctx context.Context, now time.Time) (Reading, error) {
			peak, err := src.PeakEgress(ctx, now.Add(-capacityWindow))
			if err != nil {
				return Reading{Level: LevelUnknown}, err
			}
			return capacityReading(peak, now), nil
		}),
	}
}

func capacityReading(peak *Peak, now time.Time) Reading {
	switch {
	case peak == nil:
		return Reading{Level: LevelUnknown}
	case peak.Mbps < capacityWarnMbps:
		return Reading{Level: LevelOK}
	}
	return Reading{Level: LevelWarning, Text: fmt.Sprintf(
		"o pico de saída das lives nos últimos 7 dias foi %.0f Mbps (%s; limite %d): o teto de CPU da VPS fica perto de %d Mbps, uns %.0f espectadores de live ao mesmo tempo; hora de planejar mais vCPU",
		peak.Mbps, clock(peak.Minute, now), capacityWarnMbps, capacityCeilMbps, math.Round(capacityCeilMbps/capacityViewerMbps))}
}
