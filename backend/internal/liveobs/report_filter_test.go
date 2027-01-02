package liveobs

import (
	"slices"
	"testing"
)

func TestAppCountsDaVersaoMaisNovaParaAMaisVelha(t *testing.T) {
	var sessions []SessionStats
	for _, v := range []string{"0.8.4", "0.8.34", "0.8.9", "0.10.0", ""} {
		sessions = append(sessions, SessionStats{Target: "desktop", AppVersion: v, UserID: "ana"},
			SessionStats{Target: "desktop", AppVersion: v, UserID: "ana"})
	}
	var got []string
	for _, a := range appCounts(sessions) {
		if a.People != 1 {
			t.Errorf("%s: %d pessoas, quer 1", a.Version, a.People)
		}
		got = append(got, a.Version)
	}
	if want := []string{"0.10.0", "0.8.34", "0.8.9", "0.8.4", ""}; !slices.Equal(got, want) {
		t.Errorf("ordem = %q, quer %q", got, want)
	}
}
