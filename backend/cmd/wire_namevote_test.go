package main

import (
	"testing"
	"time"
)

func TestNameVoteEndsAt(t *testing.T) {
	if nameVoteEndsAt("") != nil || nameVoteEndsAt("  ") != nil {
		t.Fatal("sem variável devia desligar")
	}
	if nameVoteEndsAt("15/12/2026") != nil {
		t.Fatal("data inválida devia desligar")
	}
	got := nameVoteEndsAt(" 2026-12-15T23:59:00-03:00 ")
	if got == nil || !got.Equal(time.Date(2026, 12, 16, 2, 59, 0, 0, time.UTC)) {
		t.Fatalf("data = %v", got)
	}
}
