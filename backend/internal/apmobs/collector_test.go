package apmobs

import (
	"context"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"
)

type fakeTraceSource struct {
	endpoints []apptrace.EndpointStat
	traces    []apptrace.RepresentativeTrace
}

func (f *fakeTraceSource) TakeEndpoints(int) []apptrace.EndpointStat {
	out := f.endpoints
	f.endpoints = nil
	return out
}

func (f *fakeTraceSource) TakeTraces(int) []apptrace.RepresentativeTrace {
	out := f.traces
	f.traces = nil
	return out
}

type fakeCollectorStore struct {
	windows []EndpointWindow
	traces  []apptrace.RepresentativeTrace
	deleted time.Time
}

func (f *fakeCollectorStore) InsertEndpointWindows(_ context.Context, rows []EndpointWindow) error {
	f.windows = append(f.windows, rows...)
	return nil
}

func (f *fakeCollectorStore) InsertTraces(_ context.Context, traces []apptrace.RepresentativeTrace) error {
	f.traces = append(f.traces, traces...)
	return nil
}

func (f *fakeCollectorStore) DeleteExpired(_ context.Context, before time.Time) error {
	f.deleted = before
	return nil
}

func TestCollectorTickAndRetention(t *testing.T) {
	base := time.Date(2026, 12, 27, 12, 0, 0, 0, time.UTC)
	src := &fakeTraceSource{
		endpoints: []apptrace.EndpointStat{{Route: "GET /x", ResponseKind: "json", Requests: 2, Buckets: []int64{2}}},
		traces:    []apptrace.RepresentativeTrace{{Bucket: "slow", Summary: apptrace.Summary{Route: "GET /x"}}},
	}
	store := &fakeCollectorStore{}
	c := NewCollector(src, store)
	c.window = base
	c.now = func() time.Time { return base.Add(2 * time.Minute) }

	if err := c.Tick(context.Background()); err != nil {
		t.Fatalf("Tick 1 erro: %v", err)
	}
	if len(store.windows) != 1 || len(store.traces) != 0 {
		t.Fatalf("antes de 5min: windows=%d traces=%d", len(store.windows), len(store.traces))
	}

	c.now = func() time.Time { return base.Add(6 * time.Minute) }
	if err := c.Tick(context.Background()); err != nil {
		t.Fatalf("Tick 2 erro: %v", err)
	}
	if len(store.traces) != 1 {
		t.Fatalf("apos 5min esperava 1 trace, got %d", len(store.traces))
	}

	ret := NewRetention(store)
	ret.now = func() time.Time { return base }
	if err := ret.Tick(context.Background()); err != nil {
		t.Fatalf("Retention erro: %v", err)
	}
	if !store.deleted.Equal(base.Add(-retentionAge)) {
		t.Fatalf("deleted = %v", store.deleted)
	}
}

func TestCollectorAndRetentionRunStopOnCancel(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	store := &fakeCollectorStore{}
	NewCollector(&fakeTraceSource{}, store).Run(ctx)
	NewRetention(store).Run(ctx)

	ctx2, cancel2 := context.WithCancel(context.Background())
	ticks := 0
	runPeriodic(ctx2, time.Millisecond, "teste", func(context.Context) error {
		ticks++
		cancel2()
		return nil
	})
	if ticks == 0 {
		t.Fatalf("esperava ao menos 1 tick")
	}
}
