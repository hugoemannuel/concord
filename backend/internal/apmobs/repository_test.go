package apmobs

import (
	"context"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"
)

var bg = context.Background()

func counts(size int, at map[int]int64) []int64 {
	out := make([]int64, size)
	for i, n := range at {
		out[i] = n
	}
	return out
}

func stat(route string, change func(*apptrace.EndpointStat)) apptrace.EndpointStat {
	s := apptrace.EndpointStat{
		Route: route, ResponseKind: "json", Requests: 100, TotalMs: 1000, DBMs: 600, AppMs: 300, OtherMs: 100,
		QueryCount: 200, MaxMs: 30, Buckets: counts(15, map[int]int64{2: 100}),
	}
	if change != nil {
		change(&s)
	}
	return s
}

func noErr(t testing.TB, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

const insertOldWindow = `INSERT INTO apm_endpoint_windows (window_at, route, response_kind, requests, errors, total_ms, p50_ms, p95_ms, max_ms, buckets)
	VALUES ($1, $2, $3, $4, 1, 50, 1, 1, $5, $6)`

// A migration só cria: nada do que está em produção é apagado ou reescrito.
func TestMigrationNaoMexeNosDados(t *testing.T) {
	db := newTestDB(t, firstMigration)
	mustExec(t, db, insertOldWindow, at("10:00"), "GET /a", "json", 10, 30.0, counts(15, map[int]int64{0: 10}))
	mustExec(t, db, insertOldWindow, at("10:00"), ignoredRoute, "json", 1, 9e6, counts(15, map[int]int64{14: 1}))
	for _, m := range []string{fullMigration, fullRollback, fullMigration} {
		runMigration(t, db, m)
		if n := count(t, db, `SELECT count(*) FROM apm_endpoint_windows`); n != 2 {
			t.Fatalf("%s mudou as linhas antigas: ficaram %d", m, n)
		}
	}
	if n := count(t, db, `SELECT count(*) FROM apm_minutes`); n != 0 {
		t.Fatalf("a migration copiou %d linhas", n)
	}
}

// Antes de apm_minutes existir, o total do minuto sai da soma das rotas; depois,
// só de apm_minutes (senão contaria em dobro).
func TestTotaisJuntamAMedicaoAntiga(t *testing.T) {
	db := newTestDB(t, firstMigration, fullMigration)
	repo := NewRepository(db)
	mustExec(t, db, insertOldWindow, at("10:00"), "GET /a", "json", 10, 30.0, counts(15, map[int]int64{0: 10}))
	mustExec(t, db, insertOldWindow, at("10:00"), "GET /a", "error", 2, 80.0, counts(15, map[int]int64{4: 2}))

	old, err := repo.ServerTotals(bg, at("10:00"), at("10:05"))
	noErr(t, err)
	if old.minutes != 1 || old.requests != 12 || old.maxMs != 80 || old.buckets[0] != 10 || old.buckets[4] != 2 {
		t.Fatalf("só medição antiga = %+v", old)
	}
	noErr(t, repo.InsertMinute(bg, MinuteRow{WindowAt: at("10:01"), EndpointStat: stat("", nil)}))
	noErr(t, repo.InsertEndpointWindows(bg, []EndpointWindow{{WindowAt: at("10:01"), EndpointStat: stat("GET /a", nil)}}))
	both, err := repo.ServerTotals(bg, at("10:00"), at("10:05"))
	noErr(t, err)
	if both.minutes != 2 || both.requests != 112 {
		t.Fatalf("antiga e nova = %+v", both)
	}
	bounds, err := repo.MeasuredBounds(bg)
	noErr(t, err)
	if !bounds.first.Equal(at("10:00")) || !bounds.last.Equal(at("10:01")) || !bounds.detailed.Equal(at("10:01")) {
		t.Fatalf("limites = %v %v %v", bounds.first, bounds.last, bounds.detailed)
	}
}

// O /ws que ficou gravado (conexões de horas) não entra em relatório nenhum.
func TestRelatoriosIgnoramOWsAntigo(t *testing.T) {
	db := newTestDB(t, firstMigration, fullMigration)
	repo := NewRepository(db)
	ws := stat(ignoredRoute, func(s *apptrace.EndpointStat) { s.TotalMs, s.Errors, s.Statuses = 9e6, 1, map[int]int{500: 1} })
	noErr(t, repo.InsertEndpointWindows(bg, []EndpointWindow{
		{WindowAt: at("10:00"), EndpointStat: ws}, {WindowAt: at("10:00"), EndpointStat: stat("GET /a", nil)},
	}))
	noErr(t, repo.InsertTraces(bg, []apptrace.RepresentativeTrace{{
		Bucket: "slow", Summary: apptrace.Summary{CapturedAt: at("10:00"), Route: ignoredRoute, Spans: []apptrace.Span{}},
	}}))
	from, to := at("10:00"), at("10:05")
	total, err := repo.ServerTotals(bg, from, to)
	noErr(t, err)
	points, err := repo.ServerTimeline(bg, from, to, time.Minute)
	noErr(t, err)
	if total.totalMs != 1000 || len(points) != 1 || points[0].totalMs != 1000 {
		t.Fatalf("total = %+v, pontos = %+v", total, points)
	}
	routes, err := repo.Routes(bg, from, to, 10)
	noErr(t, err)
	if len(routes) != 1 || routes[0].route != "GET /a" {
		t.Fatalf("rotas = %+v", routes)
	}
	detail, err := NewReports(repo).EndpointDetail(bg, Window{From: from, To: to}, ignoredRoute)
	noErr(t, err)
	if detail.Requests != 0 || len(detail.Statuses) != 0 || len(detail.Traces) != 0 || detail.Timeline[0].Count != 0 {
		t.Fatalf("detalhe do /ws = %+v", detail)
	}
}

// Duas gravações no mesmo minuto (relógio que adianta, troca de processo no
// deploy) somam; antes a segunda apagava a primeira.
func TestGravarOMesmoMinutoSoma(t *testing.T) {
	repo := NewRepository(newTestDB(t, firstMigration, fullMigration))
	failing := stat("GET /a", func(s *apptrace.EndpointStat) {
		s.Errors, s.Errors5xx, s.Statuses = 5, 2, map[int]int{404: 3, 500: 2}
	})
	for range 2 {
		noErr(t, repo.InsertMinute(bg, MinuteRow{WindowAt: at("10:00"), EndpointStat: failing}))
		noErr(t, repo.InsertEndpointWindows(bg, []EndpointWindow{{WindowAt: at("10:00"), EndpointStat: failing}}))
	}
	noErr(t, repo.InsertEndpointWindows(bg, []EndpointWindow{{WindowAt: at("10:01"), EndpointStat: stat("GET /a", nil)}}))

	total, err := repo.ServerTotals(bg, at("10:00"), at("10:01"))
	noErr(t, err)
	if total.requests != 200 || total.errors5xx != 4 || total.buckets[2] != 200 || total.minutes != 1 {
		t.Fatalf("minuto = %+v", total)
	}
	routes, err := repo.Routes(bg, at("10:00"), at("10:02"), 10)
	noErr(t, err)
	if len(routes) != 1 || routes[0].requests != 300 || routes[0].dbMs != 1800 {
		t.Fatalf("rotas = %+v", routes)
	}
	statuses, err := repo.RouteStatuses(bg, at("10:00"), at("10:02"), "GET /a")
	noErr(t, err)
	if len(statuses) != 2 || statuses[0] != (StatusCount{404, 6}) || statuses[1] != (StatusCount{500, 4}) {
		t.Fatalf("status = %+v", statuses)
	}
}

func TestConsultasGuardadasPorRota(t *testing.T) {
	repo := NewRepository(newTestDB(t, firstMigration, fullMigration))
	heavy, light := apptrace.ShapeOf("SELECT * FROM messages WHERE id = 7"), apptrace.ShapeOf("SELECT 1")
	row := func(when string, shape *apptrace.Shape, route string, calls int, ms float64) QueryWindow {
		return QueryWindow{WindowAt: at(when), QueryStat: apptrace.QueryStat{
			Shape: shape, Route: route, Requests: 2, Calls: calls, RepeatedRequests: 1, MaxPerRequest: calls, TotalMs: ms, MaxMs: ms / 2,
		}}
	}
	noErr(t, repo.InsertQueries(bg, []QueryWindow{
		row("10:05", heavy, "GET /a", 10, 500), row("10:05", heavy, "GET /b", 5, 100), row("10:05", light, "GET /a", 1, 1),
	}))
	noErr(t, repo.InsertQueries(bg, []QueryWindow{row("10:05", heavy, "GET /a", 10, 500), row("10:10", heavy, "GET /a", 2, 40)}))

	all, err := repo.Queries(bg, at("10:00"), at("10:30"), "", 10)
	noErr(t, err)
	if len(all) != 2 || all[0].Calls != 27 || all[0].TotalMs != 1140 || all[0].RouteCount != 2 || all[0].Routes[0] != "GET /a" {
		t.Fatalf("consultas = %+v", all)
	}
	if all[0].SQL != "SELECT * FROM messages WHERE id = ?" && all[0].SQL != heavy.SQL {
		t.Fatalf("sql = %q", all[0].SQL)
	}
	onlyB, err := repo.Queries(bg, at("10:00"), at("10:30"), "GET /b", 10)
	noErr(t, err)
	if len(onlyB) != 1 || onlyB[0].Calls != 5 {
		t.Fatalf("consultas da rota = %+v", onlyB)
	}
	// A janela das 10:05 cobre 10:00 a 10:05: um trecho dentro dela mostra a
	// janela, e um trecho depois não.
	inside, err := repo.Queries(bg, at("10:02"), at("10:03"), "GET /b", 10)
	noErr(t, err)
	after, err := repo.Queries(bg, at("10:05"), at("10:08"), "GET /b", 10)
	noErr(t, err)
	if len(inside) != 1 || len(after) != 0 {
		t.Fatalf("trecho curto: dentro = %d, depois = %d", len(inside), len(after))
	}

	id, err := parseQueryID(all[0].ID)
	noErr(t, err)
	points, err := repo.QueryTimeline(bg, at("10:00"), at("10:30"), 5*time.Minute, id)
	noErr(t, err)
	if len(points) != 2 {
		t.Fatalf("linha do tempo = %+v", points)
	}
	for _, p := range points {
		if p.At.Equal(at("10:00")) && p.Calls != 25 || p.At.Equal(at("10:05")) && p.Calls != 2 {
			t.Fatalf("ponto = %+v", p)
		}
	}
	if _, _, err := repo.QueryText(bg, 1); err != ErrQueryNotFound {
		t.Fatalf("consulta que não existe = %v", err)
	}
	if _, err := parseQueryID("xyz"); err != ErrQueryNotFound {
		t.Fatalf("id torto = %v", err)
	}
}

func TestExemplosPorTipo(t *testing.T) {
	repo := NewRepository(newTestDB(t, firstMigration, fullMigration))
	var traces []apptrace.RepresentativeTrace
	for i := range 10 {
		for _, status := range []int{200, 500} {
			traces = append(traces, apptrace.RepresentativeTrace{Bucket: "slow", Summary: apptrace.Summary{
				CapturedAt: at("10:00").Add(time.Duration(i) * time.Minute), Route: "GET /a", Status: status,
				TotalMs: float64(i), Spans: []apptrace.Span{{Kind: "db", Name: "SELECT FROM x"}},
			}})
		}
	}
	noErr(t, repo.InsertTraces(bg, traces))
	got, err := repo.Traces(bg, at("10:00"), at("11:00"), "GET /a", 2)
	noErr(t, err)
	if len(got) != 4 || got[0].TotalMs != 9 || got[3].TotalMs != 8 || len(got[0].Spans) != 1 {
		t.Fatalf("exemplos = %+v", got)
	}
}

func TestLimpezaApagaTodasAsTabelas(t *testing.T) {
	db := newTestDB(t, firstMigration, fullMigration)
	repo := NewRepository(db)
	fill := func(when time.Time, sql string) {
		noErr(t, repo.InsertMinute(bg, MinuteRow{WindowAt: when, EndpointStat: stat("", nil)}))
		noErr(t, repo.InsertEndpointWindows(bg, []EndpointWindow{{WindowAt: when, EndpointStat: stat("GET /a", nil)}}))
		noErr(t, repo.InsertTraces(bg, []apptrace.RepresentativeTrace{{Summary: apptrace.Summary{CapturedAt: when, Spans: []apptrace.Span{}}}}))
		noErr(t, repo.InsertQueries(bg, []QueryWindow{{WindowAt: when, QueryStat: apptrace.QueryStat{Shape: apptrace.ShapeOf(sql)}}}))
		windows, samples := sanitizeRenderBatch(RenderBatchInput{
			Windows: []RenderWindowInput{{Screen: "Chat", Phase: "mount", Renders: 1}},
			Samples: []RenderSampleInput{{Screen: "Chat", Phase: "mount", ActualMs: 40}},
		}, "0.8.0", when)
		noErr(t, repo.UpsertRenderWindows(bg, windows))
		noErr(t, repo.InsertRenderSamples(bg, samples))
	}
	fill(testNow.Add(-20*24*time.Hour), "SELECT a FROM velha")
	fill(testNow, "SELECT a FROM nova")
	noErr(t, repo.DeleteExpired(bg, testNow.Add(-retentionAge)))
	for _, table := range []string{
		"apm_minutes", "apm_endpoint_windows", "apm_traces", "apm_query_windows", "apm_queries",
		"apm_render_windows", "apm_render_versions", "apm_render_samples",
	} {
		if n := count(t, db, "SELECT count(*) FROM "+table); n != 1 {
			t.Errorf("%s ficou com %d linhas", table, n)
		}
	}
}
