package apmobs

import (
	"testing"

	"gin-quickstart/backend/internal/platform/apptrace"
)

func TestLinhasDasRotas(t *testing.T) {
	routeOf := func(name string, requests int, totalMs float64) routeAggregate {
		return routeAggregate{route: name, aggregate: aggregate{
			requests: requests, totalMs: totalMs, maxMs: 40, buckets: []int64{0, 0, 0, 0, 0, int64(requests)},
		}}
	}
	rows := []routeAggregate{
		routeOf(apptrace.OtherRoutes, 5000, 1000),
		routeOf("GET /usada", 100, 600),
		routeOf("GET /rara", 5, 400),
	}
	before := map[string]aggregate{
		"GET /usada": routeOf("", 80, 0).aggregate,
		"GET /rara":  routeOf("", 80, 0).aggregate,
	}
	got := endpointRows(rows, before, aggregate{minutes: 10, totalMs: 2000})

	rest, used, rare := got[0], got[1], got[2]
	// A soma das demais rotas tem 50 vezes mais pedidos, mas não é a rota mais usada.
	if used.Popularity != 5 || rare.Popularity != 1 {
		t.Errorf("popularidade = %d e %d, quer 5 e 1", used.Popularity, rare.Popularity)
	}
	if used.RequestsPerMin != 10 || used.TimeSharePct != 30 {
		t.Errorf("GET /usada = %v por min e %v%% do tempo, quer 10 e 30%%", used.RequestsPerMin, used.TimeSharePct)
	}
	if used.PrevRequests != 80 || used.PrevProblemMs == nil {
		t.Errorf("GET /usada sem a comparação com o período anterior: %+v", used)
	}
	if rare.PrevRequests != 80 || rare.PrevProblemMs != nil {
		t.Errorf("GET /rara = %+v; com 5 pedidos não dá para comparar o p95", rare)
	}
	if rest.PrevRequests != 0 || rest.PrevProblemMs != nil {
		t.Errorf("sem período anterior = %+v", rest)
	}
}
