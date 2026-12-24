package main

import (
	"testing"
	"time"
)

func TestEnvTime(t *testing.T) {
	if envTime("APOIO_ATE", "") != nil || envTime("APOIO_ATE", "  ") != nil {
		t.Fatal("sem valor deveria desligar")
	}
	if envTime("APOIO_ATE", "amanhã") != nil {
		t.Fatal("data inválida deveria desligar")
	}
	got := envTime("APOIO_ATE", " 2026-12-31T23:59:00-03:00 ")
	want := time.Date(2026, 12, 31, 23, 59, 0, 0, time.FixedZone("", -3*60*60))
	if got == nil || !got.Equal(want) {
		t.Fatalf("got %v, want %v", got, want)
	}
}

func TestEnvMegabytes(t *testing.T) {
	for raw, want := range map[string]int64{"": 7 << 20, "3": 3 << 20, "zero": 7 << 20, "-1": 7 << 20} {
		t.Setenv("TESTE_MB", raw)
		if got := envMegabytes("TESTE_MB", 7); got != want {
			t.Errorf("%q: %d, quer %d", raw, got, want)
		}
	}
}
