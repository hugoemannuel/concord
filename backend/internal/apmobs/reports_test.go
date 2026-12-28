package apmobs

import (
	"errors"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"
)

// seedReports: uma hora medida (10:00 a 11:00) e a hora anterior. "GET /a"
// ficou lenta; "GET /b" falha; o minuto 10:30 não foi medido.
func seedReports(t *testing.T) *Reports {
	t.Helper()
	repo := NewRepository(newTestDB(t, firstMigration, fullMigration))
	shape := apptrace.ShapeOf("SELECT * FROM messages WHERE channel_id = $1")
	for m := range 120 {
		when := at("09:00").Add(time.Duration(m) * time.Minute)
		if m == 90 {
			continue
		}
		bucket, ms := 2, 1000.0
		if m >= 60 {
			bucket, ms = 9, 40_000.0
		}
		slow := stat("GET /a", func(s *apptrace.EndpointStat) {
			s.TotalMs, s.DBMs, s.MaxMs, s.Buckets = ms, ms/2, ms/100, counts(15, map[int]int64{bucket: 100})
		})
		failing := stat("GET /b", func(s *apptrace.EndpointStat) {
			s.ResponseKind, s.Requests, s.Errors, s.Errors5xx = "error", 10, 10, 10
			s.Statuses, s.Buckets = map[int]int{500: 10}, counts(15, map[int]int64{2: 10})
		})
		okB := stat("GET /b", nil)
		total := stat("", func(s *apptrace.EndpointStat) {
			s.Requests, s.Errors, s.Errors5xx = 210, 10, 10
			s.TotalMs, s.DBMs = slow.TotalMs+failing.TotalMs+okB.TotalMs, slow.DBMs+failing.DBMs+okB.DBMs
			s.Buckets = counts(15, map[int]int64{2: 110, bucket: 100})
		})
		noErr(t, repo.InsertMinute(bg, MinuteRow{WindowAt: when, EndpointStat: total}))
		noErr(t, repo.InsertEndpointWindows(bg, []EndpointWindow{
			{WindowAt: when, EndpointStat: slow}, {WindowAt: when, EndpointStat: failing}, {WindowAt: when, EndpointStat: okB},
		}))
		if m%5 == 0 && m > 0 {
			noErr(t, repo.InsertQueries(bg, []QueryWindow{{WindowAt: when, QueryStat: apptrace.QueryStat{
				Shape: shape, Route: "GET /a", Requests: 100, Calls: 500, RepeatedRequests: 100, MaxPerRequest: 9, TotalMs: 50_000, MaxMs: 700,
			}}}))
		}
	}
	return NewReports(repo)
}

func hour(t *testing.T, from, to string) Window {
	t.Helper()
	w, err := ParseWindow("6h", rfc(at(from)), rfc(at(to)), testNow)
	noErr(t, err)
	return w
}

func TestSummary(t *testing.T) {
	r := seedReports(t)
	got, err := r.Summary(bg, hour(t, "10:00", "11:00"))
	noErr(t, err)
	if got.Current.Minutes != 59 || got.Current.Requests != 59*210 || got.Current.RequestsPerMin != 210 {
		t.Fatalf("atual = %+v", got.Current)
	}
	if got.Previous == nil || got.Previous.P95Ms >= got.Current.P95Ms {
		t.Fatalf("anterior = %+v", got.Previous)
	}
	if len(got.Timeline) != 60 || got.Timeline[30].Minutes != 0 || got.Timeline[31].Minutes != 1 {
		t.Fatalf("linha do tempo com %d pontos", len(got.Timeline))
	}
	// A de cima continua com o período inteiro: 6 horas de 5 em 5 minutos.
	if len(got.Period.Points) != 73 || got.Period.BucketMinutes != 5 || !got.Period.To.Equal(testNow) {
		t.Fatalf("período = %d pontos de %d min até %v", len(got.Period.Points), got.Period.BucketMinutes, got.Period.To)
	}
	c := got.Collection
	if !c.FirstAt.Equal(at("09:00")) || !c.LastAt.Equal(at("10:59")) || c.Minutes != 59 || c.ExpectedMinutes != 60 {
		t.Fatalf("coleta = %+v", c)
	}
}

func TestSummarySemColetaAntesNaoCompara(t *testing.T) {
	r := seedReports(t)
	got, err := r.Summary(bg, hour(t, "09:00", "10:00"))
	noErr(t, err)
	if got.Previous != nil {
		t.Fatalf("comparou com um período sem medição: %+v", got.Previous)
	}
	empty := NewReports(NewRepository(newTestDB(t, firstMigration, fullMigration)))
	got, err = empty.Summary(bg, hour(t, "09:00", "10:00"))
	noErr(t, err)
	if got.Collection.FirstAt != nil || got.Current.Requests != 0 || len(got.Timeline) != 60 {
		t.Fatalf("banco vazio = %+v", got)
	}
}

func TestEndpointsComparaEJuntaOErroNaRota(t *testing.T) {
	r := seedReports(t)
	got, err := r.Endpoints(bg, hour(t, "10:00", "11:00"))
	noErr(t, err)
	if len(got.Endpoints) != 2 {
		t.Fatalf("a rota com falha virou outra linha: %+v", got.Endpoints)
	}
	a, b := got.Endpoints[0], got.Endpoints[1]
	if a.Route != "GET /a" || a.PrevProblemMs == nil || *a.PrevProblemMs >= a.ProblemMs || a.TimeSharePct < 90 {
		t.Fatalf("GET /a = %+v", a)
	}
	if b.Requests != 59*110 || b.ErrorPct < 9 || b.ErrorPct > 9.2 {
		t.Fatalf("GET /b = %+v", b)
	}
}

func TestEndpointDetail(t *testing.T) {
	r := seedReports(t)
	got, err := r.EndpointDetail(bg, hour(t, "10:00", "11:00"), "GET /b")
	noErr(t, err)
	if len(got.Statuses) != 1 || got.Statuses[0] != (StatusCount{500, 590}) || len(got.Timeline) != 60 || got.Previous == nil {
		t.Fatalf("detalhe = %+v", got)
	}
	if got.Queries == nil || got.Traces == nil {
		t.Fatal("listas vazias viraram null")
	}
	a, err := r.EndpointDetail(bg, hour(t, "10:00", "11:00"), "GET /a")
	noErr(t, err)
	if len(a.Queries) != 1 || a.Queries[0].MaxPerRequest != 9 || a.Queries[0].DBSharePct <= 0 {
		t.Fatalf("consultas da rota = %+v", a.Queries)
	}
	none, err := r.EndpointDetail(bg, hour(t, "10:00", "11:00"), "GET /nada")
	noErr(t, err)
	if none.Requests != 0 || none.Current.Minutes != 59 || none.Previous != nil {
		t.Fatalf("rota sem pedido = %+v", none)
	}
}

func TestQueriesEDetalhe(t *testing.T) {
	r := seedReports(t)
	w := hour(t, "10:00", "11:00")
	got, err := r.Queries(bg, w)
	noErr(t, err)
	if len(got.Queries) != 1 || got.Queries[0].AvgMs != 100 || got.DBTotalMs <= 0 {
		t.Fatalf("consultas = %+v", got)
	}
	detail, err := r.QueryDetail(bg, w, got.Queries[0].ID)
	noErr(t, err)
	if detail.TotalMs != got.Queries[0].TotalMs || len(detail.UsedBy) != 1 || detail.BucketMinutes != 5 || len(detail.Timeline) != 12 {
		t.Fatalf("detalhe = %+v", detail)
	}
	if _, err := r.QueryDetail(bg, w, "ffff"); !errors.Is(err, ErrQueryNotFound) {
		t.Fatalf("consulta sumida = %v", err)
	}
}

func TestAttentionDePontaAPonta(t *testing.T) {
	r := seedReports(t)
	got, err := r.Attention(bg, hour(t, "10:00", "11:00"))
	noErr(t, err)
	found := map[string]bool{}
	for _, item := range got {
		found[item.Kind] = true
	}
	if !found[AttentionFailing] || !found[AttentionSlower] || !found[AttentionHeavyQuery] {
		t.Fatalf("avisos = %v", kinds(got))
	}
}

func TestRender(t *testing.T) {
	repo := NewRepository(newTestDB(t, firstMigration, fullMigration))
	send := func(when, target, version string, slow int) {
		windows, samples := sanitizeRenderBatch(RenderBatchInput{
			Target: target,
			Windows: []RenderWindowInput{{
				Screen: "AppShell", Phase: "update", Renders: 100, SlowRenders: slow, TotalMs: 500, BaseTotalMs: 1000,
				MaxMs: 60, Buckets: counts(12, map[int]int64{1: int64(100 - slow), 6: int64(slow)}),
			}},
			Samples: []RenderSampleInput{{Screen: "AppShell", Phase: "update", ActualMs: 60, RoutePattern: "/friends"}},
		}, version, at(when))
		noErr(t, repo.UpsertRenderWindows(bg, windows))
		noErr(t, repo.InsertRenderSamples(bg, samples))
	}
	send("09:10", "web", "0.8.9", 0)
	send("10:10", "web", "0.8.9", 10)
	send("10:10", "desktop", "0.8.10", 50)
	send("10:40", "desktop", "0.8.10", 50)
	r := NewReports(repo)
	w := hour(t, "10:00", "11:00")

	got, err := r.Render(bg, w)
	noErr(t, err)
	if got.TotalRenders != 300 || got.Current.SlowRenders != 110 || got.Previous == nil || got.Previous.SlowRenders != 0 {
		t.Fatalf("telas = %+v", got)
	}
	if len(got.Versions) != 2 || got.Versions[0].AppVersion != "0.8.10" || got.Versions[0].SlowPct != 50 || got.Versions[1].SlowPct != 10 {
		t.Fatalf("versões = %+v", got.Versions)
	}
	if len(got.Timeline) != 60 || got.Timeline[10].Count != 200 || got.Timeline[11].Minutes != 0 {
		t.Fatalf("linha do tempo com %d pontos: %+v", len(got.Timeline), got.Timeline[10])
	}
	if len(got.Screens) != 1 || got.Screens[0].PrevProblemMs == nil {
		t.Fatalf("telas = %+v", got.Screens)
	}
	detail, err := r.RenderDetail(bg, w, "AppShell")
	noErr(t, err)
	if detail.Renders != 300 || detail.MemoSavedPct != 50 || len(detail.Samples) != 3 || len(detail.Versions) != 2 {
		t.Fatalf("detalhe = %+v", detail)
	}
	none, err := r.RenderDetail(bg, w, "Profile")
	noErr(t, err)
	if none.Samples == nil || none.Versions == nil || none.Renders != 0 {
		t.Fatalf("tela sem medição = %+v", none)
	}
}
