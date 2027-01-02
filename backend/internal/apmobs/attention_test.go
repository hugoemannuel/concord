package apmobs

import (
	"testing"

	"gin-quickstart/backend/internal/platform/apptrace"
)

func ptr(v float64) *float64 { return &v }

func route(change func(*EndpointRow)) EndpointRow {
	r := EndpointRow{
		Route: "GET /x", Requests: 1000, PrevRequests: 1000, TypicalMs: 20, ProblemMs: 80, PrevProblemMs: ptr(80),
		AvgMs: 25, TotalMs: 25_000, TimeSharePct: 5, DBSharePct: 40,
	}
	change(&r)
	return r
}

func kinds(items []AttentionItem) []string {
	out := []string{}
	for _, i := range items {
		out = append(out, i.Kind+"/"+i.Severity)
	}
	return out
}

func TestAttentionPorRota(t *testing.T) {
	tests := []struct {
		name   string
		change func(*EndpointRow)
		want   string
	}{
		{"tudo bem", func(*EndpointRow) {}, ""},
		{"falha acima do limite", func(r *EndpointRow) { r.Errors5xx, r.ErrorPct = 20, 2 }, "falhas/media"},
		{"falha alta", func(r *EndpointRow) { r.Errors5xx, r.ErrorPct = 80, 8 }, "falhas/alta"},
		{"uma falha solta não é aviso", func(r *EndpointRow) { r.Requests, r.Errors5xx, r.ErrorPct = 25, 1, 4 }, ""},
		{"poucos pedidos não é aviso", func(r *EndpointRow) { r.Requests, r.Errors5xx, r.ErrorPct = 5, 5, 100 }, ""},
		{"piorou", func(r *EndpointRow) { r.ProblemMs, r.PrevProblemMs = 400, ptr(200) }, "piorou/media"},
		{"piorou muito", func(r *EndpointRow) { r.ProblemMs, r.PrevProblemMs = 900, ptr(200) }, "piorou/alta"},
		{"dobrou mas continua rápida", func(r *EndpointRow) { r.ProblemMs, r.PrevProblemMs = 60, ptr(20) }, ""},
		{"piorou com pouca amostra antes", func(r *EndpointRow) { r.ProblemMs, r.PrevProblemMs, r.PrevRequests = 900, ptr(200), 10 }, ""},
		{"sem período anterior", func(r *EndpointRow) { r.ProblemMs, r.PrevProblemMs = 900, nil }, ""},
		{"consulta repetida", func(r *EndpointRow) { r.NPlusOnePct, r.AvgMs, r.DBSharePct = 50, 100, 60 }, "repeticao/media"},
		{"repetida em quase todo pedido", func(r *EndpointRow) { r.NPlusOnePct, r.AvgMs, r.DBSharePct = 95, 100, 60 }, "repeticao/alta"},
		{"repetição barata", func(r *EndpointRow) { r.NPlusOnePct, r.AvgMs, r.DBSharePct = 95, 5, 60 }, ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := kinds(buildAttention(attentionInput{routes: []EndpointRow{route(tt.change)}}))
			if (tt.want == "") != (len(got) == 0) || (len(got) == 1 && got[0] != tt.want) || len(got) > 1 {
				t.Fatalf("avisos = %v, quer %q", got, tt.want)
			}
		})
	}
}

func TestAttentionRotaQueDominaOServidor(t *testing.T) {
	hog := route(func(r *EndpointRow) { r.TimeSharePct, r.TotalMs = 60, 90_000 })
	if got := buildAttention(attentionInput{routes: []EndpointRow{hog}}); len(got) != 0 {
		t.Fatalf("servidor com uma rota só sempre teria uma dominante: %v", kinds(got))
	}
	calm := route(func(*EndpointRow) {})
	got := buildAttention(attentionInput{routes: []EndpointRow{hog, calm, calm, calm, calm}})
	if len(got) != 1 || got[0].Kind != AttentionHeavyRoute || got[0].Pct != 60 {
		t.Fatalf("avisos = %+v", got)
	}
}

func TestAttentionConsultaETela(t *testing.T) {
	got := buildAttention(attentionInput{
		queries: []QueryRow{
			{ID: "a", Name: "SELECT FROM messages", Calls: 500, DBSharePct: 40, TotalMs: 60_000, AvgMs: 120, Routes: []string{"GET /m"}},
			{ID: "b", Calls: 30, DBSharePct: 1, TotalMs: 24_000, AvgMs: 800},
			{ID: "c", Calls: 5, DBSharePct: 90, TotalMs: 50_000, AvgMs: 10_000}, // pouca amostra
			{ID: "d", Calls: 900, DBSharePct: 60, TotalMs: 900, AvgMs: 1},       // pesa muito de quase nada
		},
		screens: []RenderScreenRow{
			{Screen: "AppShell", Phase: "update", Renders: 1000, SlowRenders: 500, ProblemMs: 60},
			{Screen: "CallOverlay", Phase: "update", Renders: 30, SlowRenders: 30, ProblemMs: 90},
		},
	})
	want := []string{"consulta/alta", "tela/alta", "consulta/media"}
	if g := kinds(got); len(g) != 3 || g[0] != want[0] || g[1] != want[1] || g[2] != want[2] {
		t.Fatalf("avisos = %v, quer %v", g, want)
	}
	if got[0].QueryID != "b" || got[0].Route != "" || got[2].Route != "GET /m" {
		t.Fatalf("consultas = %+v", got)
	}
}

func TestAttentionListaCurtaComOMaisUrgenteNaFrente(t *testing.T) {
	var routes []EndpointRow
	for i := range 10 {
		routes = append(routes, route(func(r *EndpointRow) {
			r.Errors5xx, r.ErrorPct = 20+i, float64(1+i)
			r.ProblemMs, r.PrevProblemMs = 400, ptr(200)
			r.NPlusOnePct, r.AvgMs = 50, 100
		}))
	}
	got := buildAttention(attentionInput{routes: routes})
	if len(got) != maxAttention {
		t.Fatalf("lista com %d avisos", len(got))
	}
	if got[0].Kind != AttentionFailing || got[0].Severity != severityHigh || got[0].Pct != 10 {
		t.Fatalf("primeiro = %+v", got[0])
	}
}

// A soma das rotas que passaram do teto pesa muito, mas não é uma rota para arrumar.
func TestAttentionIgnoraASomaDasDemaisRotas(t *testing.T) {
	rest := route(func(r *EndpointRow) {
		r.Route, r.TotalMs, r.TimeSharePct = apptrace.OtherRoutes, 1_000_000, 80
	})
	rows := []EndpointRow{rest}
	for range hogMinRoutes {
		rows = append(rows, route(func(*EndpointRow) {}))
	}
	if got := kinds(buildAttention(attentionInput{routes: rows})); len(got) != 0 {
		t.Errorf("avisos = %v, quer nenhum", got)
	}
}
