package apmobs

import (
	"testing"
	"time"
)

var testNow = time.Date(2026, 12, 27, 12, 7, 0, 0, time.UTC)

func at(hhmm string) time.Time {
	t, err := time.Parse("2006-01-02 15:04", "2026-12-27 "+hhmm)
	if err != nil {
		panic(err)
	}
	return t
}

func rfc(t time.Time) string { return t.Format(time.RFC3339) }

func TestParseWindowPeriodo(t *testing.T) {
	w, err := ParseWindow("", "", "", testNow)
	if err != nil || w.Spec.Key != "6h" || w.Zoomed || !w.From.Equal(at("06:07")) || !w.To.Equal(testNow) {
		t.Fatalf("padrão = %+v %v", w, err)
	}
	prev := w.Previous()
	if !prev.To.Equal(w.From) || prev.Span() != 6*time.Hour {
		t.Fatalf("anterior = %+v", prev)
	}
	wantBuckets := map[string]time.Duration{
		"5m": time.Minute, "30m": time.Minute, "6h": 5 * time.Minute, "24h": 15 * time.Minute,
		"3d": 30 * time.Minute, "7d": time.Hour, "14d": 2 * time.Hour,
	}
	for key, want := range wantBuckets {
		if w, _ := ParseWindow(key, "", "", testNow); w.Bucket() != want {
			t.Errorf("%s: ponto de %v, quer %v", key, w.Bucket(), want)
		}
	}
}

func TestParseWindowTrecho(t *testing.T) {
	w, err := ParseWindow("6h", rfc(at("10:00")), rfc(at("10:40")), testNow)
	if err != nil || !w.Zoomed || w.Span() != 40*time.Minute || w.Bucket() != time.Minute {
		t.Fatalf("trecho = %+v %v", w, err)
	}
	if !w.PeriodTo.Equal(testNow) || !w.PeriodFrom.Equal(at("06:07")) {
		t.Fatalf("a linha do tempo deveria continuar no período: %+v", w)
	}
	// O último ponto da tela passa um pouco do agora.
	if w, err := ParseWindow("6h", rfc(at("12:00")), rfc(at("12:10")), testNow); err != nil || !w.To.Equal(testNow) {
		t.Fatalf("fim depois de agora = %+v %v", w, err)
	}
	// O primeiro ponto começa um pouco antes do período (06:05 com início 06:07).
	if w, _ := ParseWindow("6h", rfc(at("06:05")), rfc(at("06:30")), testNow); !w.PeriodTo.Equal(testNow) {
		t.Fatalf("primeiro ponto não deveria deslocar o período: %+v", w)
	}
}

func TestParseWindowLinkAntigoLevaALinhaDoTempoJunto(t *testing.T) {
	from := testNow.Add(-50 * time.Hour)
	w, err := ParseWindow("6h", rfc(from), rfc(from.Add(time.Hour)), testNow)
	if err != nil {
		t.Fatal(err)
	}
	if w.PeriodTo.Sub(w.PeriodFrom) != 6*time.Hour || w.PeriodFrom.After(w.From) || w.PeriodTo.Before(w.To) {
		t.Fatalf("o trecho ficou fora da linha do tempo: %+v", w)
	}
	// Trecho maior que o período pedido: usa o menor período em que ele cabe.
	w, err = ParseWindow("5m", rfc(testNow.Add(-20*time.Hour)), rfc(testNow), testNow)
	if err != nil || w.Spec.Key != "24h" || !w.PeriodTo.Equal(testNow) {
		t.Fatalf("período = %+v %v", w, err)
	}
}

func TestParseWindowRecusa(t *testing.T) {
	for name, args := range map[string][3]string{
		"período desconhecido": {"99y", "", ""},
		"só o começo":          {"6h", rfc(at("10:00")), ""},
		"texto solto":          {"6h", "ontem", "hoje"},
		"fim antes do começo":  {"6h", rfc(at("11:00")), rfc(at("10:00"))},
		"no futuro":            {"6h", rfc(at("13:00")), rfc(at("14:00"))},
		"maior que a retenção": {"14d", rfc(testNow.Add(-15 * 24 * time.Hour)), rfc(testNow)},
	} {
		if _, err := ParseWindow(args[0], args[1], args[2], testNow); err == nil {
			t.Errorf("%s: esperava erro", name)
		}
	}
}
