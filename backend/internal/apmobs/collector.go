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
	collectInterval = time.Minute
	// traceWindow: de quanto em quanto tempo entram os exemplos e as consultas.
	traceWindow  = 5 * time.Minute
	maxEndpoints = 30
	maxTraces    = 30
	// maxQueries por janela de 5 min: no pior caso são uns 320 mil registros
	// pequenos em 14 dias (ADR 0149).
	maxQueries = 80
)

type traceSource interface {
	TakeMinute(limit int) apptrace.Minute
	TakeTraces(limit int) []apptrace.RepresentativeTrace
	TakeQueries(limit int) []apptrace.QueryStat
}

type collectorStore interface {
	InsertMinute(ctx context.Context, m MinuteRow) error
	InsertEndpointWindows(ctx context.Context, rows []EndpointWindow) error
	InsertTraces(ctx context.Context, traces []apptrace.RepresentativeTrace) error
	InsertQueries(ctx context.Context, rows []QueryWindow) error
}

// Collector grava o total e as rotas a cada minuto; os exemplos e as consultas
// a cada 5 min.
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
	minute := c.source.TakeMinute(maxEndpoints)
	rows := make([]EndpointWindow, 0, len(minute.Endpoints))
	for _, s := range minute.Endpoints {
		rows = append(rows, EndpointWindow{WindowAt: winAt, EndpointStat: s})
	}
	return errors.Join(
		c.store.InsertMinute(ctx, MinuteRow{WindowAt: winAt, EndpointStat: minute.Total}),
		c.store.InsertEndpointWindows(ctx, rows),
		c.flushDetails(ctx, at),
	)
}

func (c *Collector) flushDetails(ctx context.Context, at time.Time) error {
	window := at.Truncate(traceWindow)
	if !window.After(c.window) {
		return nil
	}
	c.window = window
	queries := c.source.TakeQueries(maxQueries)
	rows := make([]QueryWindow, 0, len(queries))
	for _, q := range queries {
		rows = append(rows, QueryWindow{WindowAt: window, QueryStat: q})
	}
	return errors.Join(
		wrap("traces", c.store.InsertTraces(ctx, c.source.TakeTraces(maxTraces))),
		wrap("consultas", c.store.InsertQueries(ctx, rows)),
	)
}

func wrap(what string, err error) error {
	if err == nil {
		return nil
	}
	return fmt.Errorf("%s: %w", what, err)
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
