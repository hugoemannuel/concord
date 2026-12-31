package serverobs

import (
	"context"
	"testing"
	"time"
)

func TestAPIRepositoryGravaLeEApaga(t *testing.T) {
	db := newTestDB(t)
	repo := NewAPIRepository(db)
	ctx := context.Background()
	now := time.Now().UTC().Truncate(time.Minute)
	rows := []APIMinute{
		{Minute: now.Add(-15 * 24 * time.Hour), Requests: 1},
		{Minute: now.Add(-2 * time.Minute), Seconds: 60, Requests: 100, Status2xx: 90, Status5xx: 10, P50Ms: ptr(5.0), P95Ms: ptr(80.0), MaxMs: ptr(900.0), WSOpen: 4, DBInUse: 2, Panics: 1},
		{Minute: now.Add(-time.Minute), Seconds: 60, Requests: 50, Status2xx: 50, P50Ms: ptr(3.0), P95Ms: ptr(40.0), WSOpen: 6, DBInUse: 1},
	}
	for _, r := range rows {
		if err := repo.InsertAPIMinute(ctx, r); err != nil {
			t.Fatal(err)
		}
	}
	// Mesmo minuto de novo (o processo novo no minuto do deploy): os contadores
	// somam e os valores do momento são os de agora.
	again := APIMinute{Minute: rows[2].Minute, Requests: 10, Status2xx: 10, P95Ms: ptr(30.0), WSOpen: 6, DBInUse: 1}
	if err := repo.InsertAPIMinute(ctx, again); err != nil {
		t.Fatal(err)
	}
	latest, err := repo.LatestAPI(ctx)
	if err != nil || latest == nil || latest.Requests != 60 || *latest.P95Ms != 40 || *latest.P50Ms != 3 || latest.WSOpen != 6 || latest.Buckets != nil || !latest.Minute.Equal(again.Minute) {
		t.Fatalf("última = %+v, %v", latest, err)
	}
	recent, err := repo.RecentAPI(ctx, 5)
	if err != nil || len(recent) != 2 || recent[0].Requests != 100 {
		t.Fatalf("últimos 5 min = %+v, %v; quer 2, do mais antigo ao mais novo", recent, err)
	}
	series, err := repo.APISeries(ctx, now.Add(-time.Hour), now.Add(time.Minute), 5*time.Minute)
	if err != nil {
		t.Fatal(err)
	}
	var total, s5xx, ws int
	for _, p := range series {
		total += p.Requests
		s5xx += p.Status5xx
		ws = max(ws, p.WSOpen)
	}
	if total != 160 || s5xx != 10 || ws != 6 {
		t.Errorf("série = %+v, quer 160 pedidos, 10 5xx, 6 ws", series)
	}
	if err := repo.Prune(ctx, now.Add(-14*24*time.Hour)); err != nil {
		t.Fatal(err)
	}
	if all, _ := repo.APISeries(ctx, now.Add(-30*24*time.Hour), now.Add(time.Minute), 24*time.Hour); sumRequests(all) != 160 {
		t.Errorf("depois da retenção = %+v, quer só os recentes", all)
	}
}

func sumRequests(points []APIPoint) int {
	n := 0
	for _, p := range points {
		n += p.Requests
	}
	return n
}

func TestAPIRepositoryVazioNaoTemUltima(t *testing.T) {
	repo := NewAPIRepository(newTestDB(t))
	if latest, err := repo.LatestAPI(context.Background()); err != nil || latest != nil {
		t.Errorf("vazio = %+v, %v; quer nil sem erro", latest, err)
	}
}

func TestAPIRepositoryRotasDoPeriodo(t *testing.T) {
	db := newTestDB(t)
	repo := NewAPIRepository(db)
	ctx := context.Background()
	at := time.Date(2026, 11, 25, 12, 5, 0, 0, time.UTC)
	windows := []RouteWindow{
		{Minute: at, Route: "GET /api/a", Requests: 100, TotalMs: 1000, P95Ms: ptr(20.0), MaxMs: ptr(50.0)},
		{Minute: at, Route: "POST /api/b", Requests: 2, Status5xx: 1, TotalMs: 30, MaxMs: ptr(25.0)},
		{Minute: at.Add(5 * time.Minute), Route: "GET /api/a", Requests: 100, TotalMs: 3000, P95Ms: ptr(60.0), MaxMs: ptr(70.0)},
		{Minute: at.Add(5 * time.Minute), Route: "GET /api/c", Requests: 1, TotalMs: 5000, MaxMs: ptr(5000.0)},
	}
	if err := repo.InsertRoutes(ctx, windows[:2]); err != nil {
		t.Fatal(err)
	}
	if err := repo.InsertRoutes(ctx, windows[2:]); err != nil {
		t.Fatal(err)
	}
	if err := repo.InsertRoutes(ctx, nil); err != nil {
		t.Fatal(err)
	}
	routes, err := repo.Routes(ctx, at.Add(-time.Minute), at.Add(time.Hour), 10)
	if err != nil {
		t.Fatal(err)
	}
	if len(routes) != 3 || routes[0].Route != "POST /api/b" || routes[1].Route != "GET /api/c" {
		t.Fatalf("rotas = %+v, quer 5xx primeiro e depois o maior tempo total", routes)
	}
	a := routes[2]
	if a.Requests != 200 || a.TotalMs != 4000 || *a.AvgMs != 20 || *a.P95Ms != 60 || *a.MaxMs != 70 {
		t.Errorf("GET /api/a = %+v", a)
	}
}

// histogram: as faixas de n pedidos rápidos (até 1 ms) e slow lentos (250 a 500 ms).
func histogram(fast, slow int64) []int64 {
	b := make([]int64, 15)
	b[0], b[8] = fast, slow
	return b
}

// O p95 do período é o de todos os pedidos: 1 minuto ruim de 10 pedidos não faz
// o p95 de 1.010 pedidos virar 500 ms.
func TestPercentilDoPeriodoSaiDasFaixasSomadas(t *testing.T) {
	repo := NewAPIRepository(newTestDB(t))
	ctx := context.Background()
	at := time.Date(2026, 12, 30, 12, 0, 0, 0, time.UTC)
	busy := APIMinute{Minute: at, Requests: 1000, P50Ms: ptr(0.5), P95Ms: ptr(0.9), MaxMs: ptr(1.0), Buckets: histogram(1000, 0)}
	bad := APIMinute{Minute: at.Add(time.Minute), Requests: 10, P50Ms: ptr(400.0), P95Ms: ptr(480.0), MaxMs: ptr(490.0), Buckets: histogram(0, 10)}
	for _, m := range []APIMinute{busy, bad} {
		if err := repo.InsertAPIMinute(ctx, m); err != nil {
			t.Fatal(err)
		}
	}
	series, err := repo.APISeries(ctx, at, at.Add(5*time.Minute), 5*time.Minute)
	if err != nil || len(series) != 1 {
		t.Fatalf("série = %+v, %v", series, err)
	}
	p := series[0]
	if *p.P50Ms > 1 || p.P95PeriodMs == nil || *p.P95PeriodMs > 1 || *p.P95Ms != 480 {
		t.Errorf("p50 = %v, p95 do período = %v, pior minuto = %v; quer os dois primeiros até 1 ms", *p.P50Ms, deref(p.P95PeriodMs), *p.P95Ms)
	}

	// Metade das janelas de antes das faixas: volta a valer o que elas guardavam.
	old := bad
	old.Minute, old.Buckets = at.Add(2*time.Minute), nil
	if err := repo.InsertAPIMinute(ctx, old); err != nil {
		t.Fatal(err)
	}
	series, err = repo.APISeries(ctx, at, at.Add(5*time.Minute), 5*time.Minute)
	if err != nil || series[0].P95PeriodMs != nil || *series[0].P50Ms < 1 || *series[0].P50Ms > 10 {
		t.Errorf("com linha antiga = %+v, %v; quer o p50 ponderado pelos pedidos e sem p95 do período", series[0], err)
	}

	windows := []RouteWindow{
		{Minute: at, Route: "GET /api/a", Requests: 1000, P95Ms: ptr(0.9), MaxMs: ptr(1.0), Buckets: histogram(1000, 0)},
		{Minute: at, Route: "GET /api/a", Requests: 10, P95Ms: ptr(480.0), MaxMs: ptr(490.0), Buckets: histogram(0, 10)},
	}
	for _, w := range windows {
		if err := repo.InsertRoutes(ctx, []RouteWindow{w}); err != nil {
			t.Fatal(err)
		}
	}
	routes, err := repo.Routes(ctx, at.Add(-time.Minute), at, 5)
	if err != nil || len(routes) != 1 || routes[0].Requests != 1010 || *routes[0].P95Ms > 1 || *routes[0].MaxMs != 490 {
		t.Errorf("rota = %+v, %v; quer 1010 pedidos somados e p95 até 1 ms", routes, err)
	}
}

func deref(v *float64) any {
	if v == nil {
		return nil
	}
	return *v
}
