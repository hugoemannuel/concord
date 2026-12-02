package apoio

import (
	"errors"
	"reflect"
	"testing"
	"time"
)

func TestValidAmount(t *testing.T) {
	for cents, ok := range map[int]bool{199: false, 200: true, 2500: true, 100000: true, 100001: false, 0: false, -500: false} {
		err := ValidAmount(cents)
		if ok && err != nil || !ok && !errors.Is(err, ErrInvalidAmount) {
			t.Errorf("ValidAmount(%d) = %v", cents, err)
		}
	}
}

func TestRankOrdenaPorSomaEDesempataPorQuemChegouPrimeiro(t *testing.T) {
	t0 := time.Date(2026, 12, 2, 10, 0, 0, 0, time.UTC)
	got := Rank([]Total{
		{UserID: "c", TotalCents: 1000, ReachedAt: t0},
		{UserID: "a", TotalCents: 5000, ReachedAt: t0.Add(time.Hour)},
		{UserID: "b", TotalCents: 5000, ReachedAt: t0},
		{UserID: "d", TotalCents: 1000, ReachedAt: t0},
	})
	var ids []string
	for _, t := range got {
		ids = append(ids, t.UserID)
	}
	if !reflect.DeepEqual(ids, []string{"b", "a", "c", "d"}) {
		t.Fatalf("ordem = %v", ids)
	}
}

func TestMapStatus(t *testing.T) {
	cases := map[string]string{
		"processed": StatusApproved, "refunded": StatusRefunded, "charged_back": StatusRefunded,
		"canceled": StatusExpired, "cancelled": StatusExpired, "failed": StatusExpired, "expired": StatusExpired,
		"action_required": StatusPending, "processing": StatusPending, "created": StatusPending, "": StatusPending,
	}
	for mp, want := range cases {
		if got := MapStatus(mp); got != want {
			t.Errorf("MapStatus(%q) = %q, want %q", mp, got, want)
		}
	}
}

func TestPositionOf(t *testing.T) {
	ranked := []Total{{UserID: "a"}, {UserID: "b"}}
	if PositionOf(ranked, "b") != 2 || PositionOf(ranked, "z") != 0 {
		t.Fatal("posição errada")
	}
}

func TestTop10Ids(t *testing.T) {
	var ranked []Total
	for i := 0; i < 12; i++ {
		ranked = append(ranked, Total{UserID: string(rune('a' + i))})
	}
	ids := TopIDs(ranked)
	if len(ids) != Slots || ids[0] != "a" || ids[9] != "j" {
		t.Fatalf("ids = %v", ids)
	}
}

func TestStatusSoAvanca(t *testing.T) {
	ok := map[[2]string]bool{
		{StatusPending, StatusApproved}: true, {StatusPending, StatusExpired}: true, {StatusPending, StatusRefunded}: true,
		{StatusExpired, StatusApproved}: true, {StatusExpired, StatusRefunded}: true, {StatusApproved, StatusRefunded}: true,
	}
	all := []string{StatusPending, StatusApproved, StatusExpired, StatusRefunded}
	for _, from := range all {
		for _, to := range all {
			if got := CanMove(from, to); got != ok[[2]string{from, to}] {
				t.Errorf("CanMove(%s, %s) = %v", from, to, got)
			}
		}
	}
}
