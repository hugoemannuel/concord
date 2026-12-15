package admin

import (
	"context"
	"testing"
	"time"
)

func TestDashboardGuardaPor30sEJuntaOAoVivo(t *testing.T) {
	counts := &fakeCounts{}
	d := NewDashboard(counts, fakeLive{online: map[string]bool{"a": true, "b": true}}, "abc123")
	now := time.Unix(1000, 0)
	d.now = func() time.Time { return now }
	ctx := context.Background()

	o, err := d.Get(ctx)
	if err != nil || o.OnlineNow != 2 || o.InCall.People != 3 || o.BackendVersion != "abc123" || !o.GeneratedAt.Equal(now) {
		t.Fatalf("Get = %+v, %v", o, err)
	}
	d.Get(ctx)
	if counts.calls != 1 {
		t.Fatalf("foi ao banco %d vezes em 30 s, quer 1", counts.calls)
	}
	now = now.Add(DashboardTTL)
	if o, _ := d.Get(ctx); o.Accounts.Total != 2 {
		t.Fatalf("depois do TTL não releu: %+v", o.Accounts)
	}
}

func TestDashboardNaoGuardaErro(t *testing.T) {
	counts := &fakeCounts{err: errBanco}
	d := NewDashboard(counts, fakeLive{}, "")
	if _, err := d.Get(context.Background()); err == nil {
		t.Fatal("erro do banco sumiu")
	}
	counts.err = nil
	if _, err := d.Get(context.Background()); err != nil || counts.calls != 2 {
		t.Fatalf("depois do erro: %v, %d idas ao banco", err, counts.calls)
	}
}

func TestCountCalls(t *testing.T) {
	got := CountCalls([][]string{{"ana", "bia"}, {"bia", "caio"}})
	if got != (CallCounts{Calls: 2, People: 3}) {
		t.Fatalf("CountCalls = %+v", got)
	}
}
