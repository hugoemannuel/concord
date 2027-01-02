package apmobs

import (
	"context"
	"errors"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"
)

type fakeTraceSource struct {
	minute  apptrace.Minute
	traces  []apptrace.RepresentativeTrace
	queries []apptrace.QueryStat
}

func (f *fakeTraceSource) TakeMinute(int) apptrace.Minute {
	out := f.minute
	f.minute = apptrace.Minute{}
	return out
}

func (f *fakeTraceSource) TakeQueries(int) []apptrace.QueryStat {
	out := f.queries
	f.queries = nil
	return out
}

func (f *fakeTraceSource) TakeTraces(int) []apptrace.RepresentativeTrace {
	out := f.traces
	f.traces = nil
	return out
}

type fakeCollectorStore struct {
	minutes   []MinuteRow
	minuteErr error
	windows   []EndpointWindow
	traces    []apptrace.RepresentativeTrace
	queries   []QueryWindow
	deleted   time.Time
}

func (f *fakeCollectorStore) InsertMinute(_ context.Context, m MinuteRow) error {
	f.minutes = append(f.minutes, m)
	return f.minuteErr
}

func (f *fakeCollectorStore) InsertQueries(_ context.Context, rows []QueryWindow) error {
	f.queries = append(f.queries, rows...)
	return nil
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
		minute: apptrace.Minute{
			Total:     apptrace.EndpointStat{Requests: 5},
			Endpoints: []apptrace.EndpointStat{{Route: "GET /x", ResponseKind: "json", Requests: 2, Buckets: []int64{2}}},
		},
		traces:  []apptrace.RepresentativeTrace{{Bucket: "slow", Summary: apptrace.Summary{Route: "GET /x"}}},
		queries: []apptrace.QueryStat{{Shape: apptrace.ShapeOf("SELECT 1"), Route: "GET /x", Calls: 4}},
	}
	store := &fakeCollectorStore{}
	c := NewCollector(src, store)
	c.window = base
	c.now = func() time.Time { return base.Add(2 * time.Minute) }

	if err := c.Tick(context.Background()); err != nil {
		t.Fatalf("Tick 1 erro: %v", err)
	}
	if len(store.windows) != 1 || len(store.traces) != 0 || len(store.queries) != 0 {
		t.Fatalf("antes de 5min: windows=%d traces=%d consultas=%d", len(store.windows), len(store.traces), len(store.queries))
	}
	if len(store.minutes) != 1 || store.minutes[0].Requests != 5 || !store.minutes[0].WindowAt.Equal(base.Add(2*time.Minute)) {
		t.Fatalf("total do minuto = %+v", store.minutes)
	}

	c.now = func() time.Time { return base.Add(6 * time.Minute) }
	if err := c.Tick(context.Background()); err != nil {
		t.Fatalf("Tick 2 erro: %v", err)
	}
	if len(store.traces) != 1 {
		t.Fatalf("apos 5min esperava 1 trace, got %d", len(store.traces))
	}
	if len(store.queries) != 1 || !store.queries[0].WindowAt.Equal(base.Add(5*time.Minute)) {
		t.Fatalf("consultas = %+v", store.queries)
	}
	// Minuto sem pedido também é gravado: é o que separa "nada chegou" de "não mediu".
	if len(store.minutes) != 2 || store.minutes[1].Requests != 0 {
		t.Fatalf("minuto parado = %+v", store.minutes)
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

// Um pedaço que falha não derruba os outros: antes, o erro das rotas pulava os
// exemplos e a janela se perdia.
func TestCollectorErroNumaParteNaoPulaAsOutras(t *testing.T) {
	base := time.Date(2026, 12, 27, 12, 0, 0, 0, time.UTC)
	src := &fakeTraceSource{traces: []apptrace.RepresentativeTrace{{Bucket: "slow"}}}
	store := &fakeCollectorStore{minuteErr: errors.New("banco fora")}
	c := NewCollector(src, store)
	c.window = base
	c.now = func() time.Time { return base.Add(5 * time.Minute) }
	if err := c.Tick(context.Background()); !errors.Is(err, store.minuteErr) {
		t.Fatalf("erro = %v", err)
	}
	if len(store.traces) != 1 {
		t.Fatalf("exemplos gravados = %d", len(store.traces))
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

// No desligamento, o pedaço que faltava vai no minuto e na janela em curso.
func TestCollectorGravaOPedacoFinalNoDesligamento(t *testing.T) {
	base := time.Date(2026, 12, 30, 12, 0, 0, 0, time.UTC)
	src := &fakeTraceSource{
		minute:  apptrace.Minute{Total: apptrace.EndpointStat{Requests: 9}},
		queries: []apptrace.QueryStat{{Shape: apptrace.ShapeOf("SELECT 1"), Route: "GET /x", Calls: 4}},
	}
	store := &fakeCollectorStore{}
	c := NewCollector(src, store)
	c.window = base
	c.now = func() time.Time { return base.Add(2*time.Minute + 20*time.Second) }
	if err := c.Flush(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(store.minutes) != 1 || store.minutes[0].Requests != 9 || !store.minutes[0].WindowAt.Equal(base.Add(3*time.Minute)) {
		t.Errorf("minuto final = %+v, quer 12:03", store.minutes)
	}
	if len(store.queries) != 1 || !store.queries[0].WindowAt.Equal(base.Add(5*time.Minute)) {
		t.Errorf("consultas = %+v, quer a janela de 12:05", store.queries)
	}
}

func TestColetaSegueOMinutoCheioDoRelogio(t *testing.T) {
	at := time.Date(2026, 12, 30, 12, 0, 29, 0, time.UTC)
	if got := untilNext(at, time.Minute); got != 31*time.Second {
		t.Errorf("próxima coleta em %v, quer 31 s (12:01:00)", got)
	}
	if got := untilNext(at.Truncate(time.Minute), time.Minute); got != time.Minute {
		t.Errorf("no minuto cheio, próxima em %v, quer 1 min", got)
	}
}
