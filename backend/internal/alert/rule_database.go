package alert

import (
	"context"
	"fmt"
	"time"

	"gin-quickstart/backend/internal/serverobs"
)

// Banco no limite, em duas regras.
//
// Pool do backend (api_metrics.db_*, do pgxpool.Stat a cada minuto): quanto os
// pedidos esperaram por uma conexão nos últimos 5 min. 200 ms por pedido em média
// já é o app travando para quem usa. A soma da janela, e não minutos seguidos: na
// crise de 28 a 30/12/2026 (157 mil segundos de espera, p95 de 16 s) a regra
// antiga, de 5 minutos seguidos acima do limite, nunca disparou, porque a fila ia
// e voltava. Com esta, o mesmo período dá cerca de dez avisos, e o dia seguinte,
// normal, nenhum. Mínimo de 500 pedidos: de madrugada uma espera solta não conta.
//
// Conexões do Postgres (host_metrics): passou de 80% do max_connections, o
// próximo programa que tentar entrar (backup, psql, o backend novo no deploy) pode
// ser recusado.
const (
	dbPoolWindowMin = 5
	dbPoolMinReqs   = 500
	dbPoolWaitMs    = 200
	dbPoolClearFor  = 30 * time.Minute

	dbConnectionsPct = 80
)

func dbPoolRule(src apiSource) Rule {
	return Rule{
		ID: "db_pool", Title: "Pool do banco no limite", Channel: ChannelInfra, Tab: "servidor",
		Hold: Hold{Clear: dbPoolClearFor},
		Check: func(ctx context.Context, now time.Time) (Reading, error) {
			rows, err := recentAPI(ctx, src, now, dbPoolWindowMin)
			if err != nil || rows == nil {
				return Reading{Level: LevelUnknown}, err
			}
			requests, waits, waitMs := poolWait(rows)
			if requests < dbPoolMinReqs || waitMs/float64(requests) < dbPoolWaitMs {
				return Reading{Level: LevelOK}, nil
			}
			return Reading{Level: LevelWarning, Text: fmt.Sprintf(
				"os pedidos esperam %.0f ms em média por uma conexão do banco (limite %d ms): %d esperas em %d pedidos nos últimos 5 min, com %d conexões no pool; veja as consultas mais pesadas em Desempenho",
				waitMs/float64(requests), dbPoolWaitMs, waits, requests, rows[len(rows)-1].DBMax)}, nil
		},
	}
}

func poolWait(rows []serverobs.APIMinute) (requests, waits int, waitMs float64) {
	for _, m := range rows {
		requests, waits, waitMs = requests+m.Requests, waits+m.DBWaits, waitMs+m.DBWaitMs
	}
	return requests, waits, waitMs
}

func dbConnectionsRule(src hostSource) Rule {
	return Rule{
		ID: "db_connections", Title: "Conexões do Postgres", Channel: ChannelInfra, Tab: "servidor",
		Hold: Hold{Warning: 3 * time.Minute, Clear: 10 * time.Minute},
		Check: func(ctx context.Context, now time.Time) (Reading, error) {
			h, err := freshHost(ctx, src, now)
			if err != nil || h == nil || h.DBConnections == nil || h.DBMaxConnections == nil {
				return Reading{Level: LevelUnknown}, err
			}
			used, limit := *h.DBConnections, *h.DBMaxConnections
			if used*100 < limit*dbConnectionsPct {
				return Reading{Level: LevelOK}, nil
			}
			return Reading{Level: LevelWarning, Text: fmt.Sprintf(
				"o Postgres está com %d de %d conexões abertas (limite %d%%): as próximas podem ser recusadas; veja quem as abriu: SELECT application_name, state, count(*) FROM pg_stat_activity GROUP BY 1, 2",
				used, limit, dbConnectionsPct)}, nil
		},
	}
}
