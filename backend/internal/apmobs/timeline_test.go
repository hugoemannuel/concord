package apmobs

import (
	"testing"
	"time"
)

func TestFillTimelineSeparaSemMedicaoDeNenhumPedido(t *testing.T) {
	buckets := make([]int64, 15)
	buckets[3] = 10
	rows := []timelineRow{
		{at: at("10:05"), aggregate: aggregate{minutes: 4, requests: 10, errors: 3, errors5xx: 1, totalMs: 100, dbMs: 60, appMs: 40, maxMs: 30, buckets: buckets}},
		{at: at("10:10"), aggregate: aggregate{minutes: 5}},
	}
	got := fillTimeline(at("10:02"), at("10:18"), 5*time.Minute, rows)
	if len(got) != 4 || !got[0].At.Equal(at("10:00")) || !got[3].At.Equal(at("10:15")) {
		t.Fatalf("eixo = %+v", got)
	}
	if got[0].Minutes != 0 || got[0].P95Ms != nil {
		t.Fatalf("sem medição = %+v", got[0])
	}
	// 10 pedidos em 4 minutos medidos: 2,5 por minuto, não 2 (o ponto tem 5 minutos).
	if got[1].Rate != 2.5 || got[1].P95Ms == nil || got[1].DBSharePct != 60 || got[1].Errors5xx != 1 {
		t.Fatalf("com pedidos = %+v", got[1])
	}
	if got[2].Minutes != 5 || got[2].Count != 0 || got[2].P95Ms != nil {
		t.Fatalf("medido e parado = %+v", got[2])
	}
}

func TestFillRouteUsaOsMinutosDoServidor(t *testing.T) {
	measured := []TimelinePoint{{At: at("10:00"), Minutes: 5}, {At: at("10:05"), Minutes: 5}, {At: at("10:10")}}
	got := fillRoute(measured, []timelineRow{{at: at("10:00"), aggregate: aggregate{minutes: 1, requests: 10, buckets: []int64{10}}}})
	if got[0].Rate != 2 || got[1].Minutes != 5 || got[1].Count != 0 || got[2].Minutes != 0 {
		t.Fatalf("rota = %+v", got)
	}
}

func TestBinStart(t *testing.T) {
	if got := binStart(at("10:07"), 5*time.Minute); !got.Equal(at("10:05")) {
		t.Fatalf("depois da origem = %v", got)
	}
	before := binOrigin.Add(-time.Minute)
	if got := binStart(before, 5*time.Minute); !got.Equal(binOrigin.Add(-5 * time.Minute)) {
		t.Fatalf("antes da origem = %v", got)
	}
}

// O p95 do período sai do histograma somado. A média dos p95 (ou o maior deles,
// como era antes) dá outro número.
func TestTotalsDoHistogramaSomado(t *testing.T) {
	quiet, busy := make([]int64, 15), make([]int64, 15)
	busy[1], quiet[9] = 990, 10
	sum := make([]int64, 15)
	for i := range sum {
		sum[i] = quiet[i] + busy[i]
	}
	a := aggregate{minutes: 10, requests: 1000, errors: 30, errors5xx: 5, totalMs: 9000, maxMs: 900, buckets: sum}
	got := a.totals()
	if got.P95Ms > 50 {
		t.Fatalf("10 pedidos lentos em 1000 não podem virar o p95: %v ms", got.P95Ms)
	}
	if got.ErrorPct != 0.5 || got.RefusedPct != 2.5 || got.RequestsPerMin != 100 {
		t.Fatalf("totais = %+v", got)
	}
	if empty := (aggregate{}).totals(); empty.RequestsPerMin != 0 || empty.P95Ms != 0 {
		t.Fatalf("vazio = %+v", empty)
	}
}
