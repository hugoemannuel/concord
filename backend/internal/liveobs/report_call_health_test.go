package liveobs

import (
	"fmt"
	"slices"
	"testing"
)

func call(target, version, user string) SessionStats {
	return SessionStats{Kind: KindCall, Target: target, AppVersion: version, UserID: user, Seconds: 1800}
}

func TestCallHealthPorAppEVersao(t *testing.T) {
	bad := call("desktop", "0.8.34", "u0")
	bad.Seconds, bad.BadMinutes, bad.Reconnects, bad.Failures, bad.ConnectMs = 3600, 6, 2, 1, fp(9000)
	sessions := []SessionStats{bad, {Kind: KindShare, Target: "desktop", UserID: "live"}}
	for i := 1; i < 5; i++ {
		s := call("desktop", "0.8.34", fmt.Sprintf("u%d", i))
		s.ConnectMs = fp(1000)
		sessions = append(sessions, s)
	}
	for i := range 5 {
		sessions = append(sessions, call("desktop", "0.8.9", fmt.Sprintf("v%d", i)))
	}
	sessions = append(sessions, call("desktop", "0.8.8", "sozinho"), call("android", "", "a"))

	rows := callHealth(sessions)
	keys := []string{}
	for _, r := range rows {
		keys = append(keys, r.Target+" "+r.Version)
	}
	// O total de cada app, as versões da mais nova para a mais velha, e nada da que só uma pessoa usa.
	if want := []string{"android ", "desktop ", "desktop 0.8.34", "desktop 0.8.9"}; !slices.Equal(keys, want) {
		t.Fatalf("linhas = %q, quer %q", keys, want)
	}
	r := rows[2]
	if r.People != 5 || r.Calls != 5 || r.Hours != 3 {
		t.Errorf("tamanho = %+v", r)
	}
	if !near(*r.BadRatio, 6.0/180) || !near(*r.ReconnectsPerHour, 2.0/3) || !near(*r.FailedRatio, 0.2) {
		t.Errorf("voz = %+v", r)
	}
	if *r.ConnectP50Ms != 1000 || *r.ConnectP90Ms != 9000 {
		t.Errorf("entrada = %v / %v", *r.ConnectP50Ms, *r.ConnectP90Ms)
	}
}

func TestCallHealthSoAsVersoesMaisNovas(t *testing.T) {
	var sessions []SessionStats
	for v := range 12 {
		for u := range minVersionPeople {
			sessions = append(sessions, call("web", fmt.Sprintf("0.8.%d", v), fmt.Sprintf("u%d", u)))
		}
	}
	rows := callHealth(sessions)
	if len(rows) != 1+maxVersionRows || rows[0].Version != "" || rows[1].Version != "0.8.11" {
		t.Errorf("linhas = %+v", rows)
	}
}
