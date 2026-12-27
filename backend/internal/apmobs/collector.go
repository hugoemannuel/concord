package apmobs

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"
)

const (
	collectInterval   = time.Minute
	traceWindow       = 5 * time.Minute
	retentionInterval = time.Hour
	retentionAge      = 14 * 24 * time.Hour
	maxEndpoints      = 30
	maxTraces         = 30
)

type traceSource interface {
	TakeEndpoints(limit int) []apptrace.EndpointStat
	TakeTraces(limit int) []apptrace.RepresentativeTrace
}

type collectorStore interface {
	InsertEndpointWindows(ctx context.Context, rows []EndpointWindow) error
	InsertTraces(ctx context.Context, traces []apptrace.RepresentativeTrace) error
}

type retentionStore interface {
	DeleteExpired(ctx context.Context, before time.Time) error
}

// Collector grava os endpoints a cada minuto e os traces representativos a cada 5 min.
type Collector struct {
	source traceSource
	store  collectorStore
	now    func() time.Time
	window time.Time
}

// NewCollector cria o coletor periódico do APM.
func NewCollector(source traceSource, store collectorStore) *Collector {
	now := time.Now()
	return &Collector{source: source, store: store, now: time.Now, window: now.Truncate(traceWindow)}
}

// Run executa a coleta a cada minuto até o contexto acabar.
func (c *Collector) Run(ctx context.Context) {
	runPeriodic(ctx, collectInterval, "coleta", c.Tick)
}

// Tick executa um ciclo único de persistência (usado também nos testes).
func (c *Collector) Tick(ctx context.Context) error {
	at := c.now()
	winAt := at.Truncate(time.Minute)
	stats := c.source.TakeEndpoints(maxEndpoints)
	rows := make([]EndpointWindow, 0, len(stats))
	for _, s := range stats {
		rows = append(rows, EndpointWindow{
			WindowAt: winAt, Route: s.Route, ResponseKind: s.ResponseKind,
			Requests: s.Requests, Errors: s.Errors, TotalMs: s.TotalMs,
			DBMs: s.DBMs, AppMs: s.AppMs, OtherMs: s.OtherMs,
			QueryCount: s.QueryCount, NPlusOneRequests: s.NPlusOneRequests,
			P50Ms: s.P50Ms, P95Ms: s.P95Ms, MaxMs: s.MaxMs, Buckets: s.Buckets,
		})
	}
	var err1 error
	if err := c.store.InsertEndpointWindows(ctx, rows); err != nil {
		err1 = fmt.Errorf("endpoints: %w", err)
	}
	return errors.Join(err1, c.flushTraces(ctx, at))
}

func (c *Collector) flushTraces(ctx context.Context, at time.Time) error {
	window := at.Truncate(traceWindow)
	if !window.After(c.window) {
		return nil
	}
	c.window = window
	traces := c.source.TakeTraces(maxTraces)
	if err := c.store.InsertTraces(ctx, traces); err != nil {
		return fmt.Errorf("traces: %w", err)
	}
	return nil
}

// Retention limpa registros antigos das 4 tabelas de APM de hora em hora.
type Retention struct {
	store retentionStore
	now   func() time.Time
}

// NewRetention cria o limpador de retenção de 14 dias.
func NewRetention(store retentionStore) *Retention {
	return &Retention{store: store, now: time.Now}
}

// Run executa a limpeza a cada hora até o contexto acabar.
func (r *Retention) Run(ctx context.Context) {
	runPeriodic(ctx, retentionInterval, "retencao", r.Tick)
}

// Tick executa uma limpeza única.
func (r *Retention) Tick(ctx context.Context) error {
	return r.store.DeleteExpired(ctx, r.now().Add(-retentionAge))
}

func runPeriodic(ctx context.Context, interval time.Duration, label string, tick func(context.Context) error) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if err := tick(ctx); err != nil {
				log.Printf("[apmobs] %s: %v", label, err)
			}
		}
	}
}
