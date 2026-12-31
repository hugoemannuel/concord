package apptrace

import (
	"context"
	"strings"
	"sync"
	"time"

	"gin-quickstart/backend/internal/platform/clientwait"
)

// Kind identifica a camada do span na sequência de eventos (waterfall).
type Kind string

const (
	KindDB    Kind = "db"
	KindApp   Kind = "app"
	KindOther Kind = "other"

	maxSpansPerTrace = 60
	// maxQueriesPerTrace: consultas diferentes num pedido só; além disso, o
	// tempo e a quantidade continuam contando, mas não por consulta.
	maxQueriesPerTrace = 64
	spansPrealloc      = 8
	// NPlusOneMinCount: a mesma consulta tantas vezes num pedido é N+1.
	NPlusOneMinCount = 3
)

// Span representa uma operação filha dentro de um pedido HTTP.
type Span struct {
	Kind       Kind    `json:"kind"`
	Name       string  `json:"name"`
	SQL        string  `json:"sql,omitempty"`
	OffsetMs   float64 `json:"offset_ms"`
	DurationMs float64 `json:"duration_ms"`
	Error      bool    `json:"error,omitempty"`
}

// Summary é o retrato finalizado de um pedido HTTP com seus spans.
type Summary struct {
	Route        string    `json:"route"`
	ResponseKind string    `json:"response_kind"`
	Status       int       `json:"status"`
	CapturedAt   time.Time `json:"captured_at"`
	TotalMs      float64   `json:"total_ms"`
	DBMs         float64   `json:"db_ms"`
	AppMs        float64   `json:"app_ms"`
	OtherMs      float64   `json:"other_ms"`
	QueryCount   int       `json:"query_count"`
	HasNPlusOne  bool      `json:"has_n_plus_one"`
	Spans        []Span    `json:"spans"`
}

type traceKey struct{}

// queryTally: uma consulta (a forma dela) dentro de um pedido.
type queryTally struct {
	shape *Shape
	calls int
	// loose: chamadas fora de lote. Só elas contam para o N+1 (um lote vai e
	// volta numa viagem só ao banco).
	loose   int
	errors  int
	totalMs float64
	maxMs   float64
}

func (q *queryTally) repeated() bool {
	return !q.shape.control && q.loose >= NPlusOneMinCount
}

// Trace acumula spans de um único pedido HTTP de forma segura para goroutines.
type Trace struct {
	start time.Time
	// waits: o tempo esperando a internet do cliente, que não conta no pedido.
	waits      *clientwait.Waits
	mu         sync.Mutex
	done       bool
	spans      []Span
	queryCount int
	dbMs       float64
	otherMs    float64
	queries    []queryTally
}

// at é o instante t contado do começo do pedido, sem a espera pelo cliente até
// agora. Ela costuma vir antes de tudo (o corpo chegando).
func (t *Trace) at(now time.Time) float64 {
	return max(0, msSince(t.start, now)-float64(t.waits.Total())/float64(time.Millisecond))
}

// NewTrace inicia o rastreio de um pedido no instante informado.
func NewTrace(start time.Time) *Trace {
	return &Trace{start: start}
}

// WithTrace anexa o trace ao contexto do pedido.
func WithTrace(ctx context.Context, tr *Trace) context.Context {
	return context.WithValue(ctx, traceKey{}, tr)
}

// FromContext devolve o trace do pedido, ou nil fora de um pedido rastreado.
func FromContext(ctx context.Context) *Trace {
	if ctx == nil {
		return nil
	}
	tr, _ := ctx.Value(traceKey{}).(*Trace)
	return tr
}

// StartSpan inicia um span manual (app ou other) e devolve a função para encerrá-lo.
func StartSpan(ctx context.Context, kind Kind, name string) func(err error) {
	tr := FromContext(ctx)
	if tr == nil {
		return func(error) {}
	}
	started := time.Now()
	offset := tr.at(started)
	return func(err error) {
		tr.RecordSpan(Span{
			Kind:       kind,
			Name:       name,
			OffsetMs:   offset,
			DurationMs: msSince(started, time.Now()),
			Error:      err != nil,
		})
	}
}

// RecordQuery registra uma query SQL normalizada (sem Args) no trace.
func (t *Trace) RecordQuery(offsetMs, durationMs float64, rawSQL string, err error) {
	t.recordQuery(offsetMs, durationMs, ShapeOf(rawSQL), err != nil, false)
}

func (t *Trace) recordQuery(offsetMs, durationMs float64, shape *Shape, failed, batched bool) {
	durationMs = max(0, durationMs)
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.done {
		return
	}
	t.queryCount++
	t.dbMs += durationMs
	t.tally(shape, durationMs, failed, batched)
	t.appendSpan(Span{
		Kind:       KindDB,
		Name:       shape.Label,
		SQL:        shape.span,
		OffsetMs:   max(0, offsetMs),
		DurationMs: durationMs,
		Error:      failed,
	})
}

// tally soma a consulta na linha dela. Um pedido tem poucas consultas
// diferentes: a busca linear sai mais barata que um mapa por pedido.
func (t *Trace) tally(shape *Shape, ms float64, failed, batched bool) {
	i := t.tallyIndex(shape.ID)
	if i < 0 {
		if len(t.queries) >= maxQueriesPerTrace {
			return
		}
		t.queries = append(t.queries, queryTally{shape: shape})
		i = len(t.queries) - 1
	}
	q := &t.queries[i]
	q.calls++
	q.totalMs += ms
	q.maxMs = max(q.maxMs, ms)
	if !batched {
		q.loose++
	}
	if failed {
		q.errors++
	}
}

func (t *Trace) tallyIndex(id uint64) int {
	for i := range t.queries {
		if t.queries[i].shape.ID == id {
			return i
		}
	}
	return -1
}

func (t *Trace) appendSpan(s Span) {
	if len(t.spans) >= maxSpansPerTrace {
		return
	}
	if t.spans == nil {
		t.spans = make([]Span, 0, spansPrealloc)
	}
	t.spans = append(t.spans, s)
}

// RecordSpan adiciona um span manual (app/other). O tempo conta sempre; o teto
// por trace vale para o que fica guardado no exemplo.
func (t *Trace) RecordSpan(s Span) {
	s.OffsetMs = max(0, s.OffsetMs)
	s.DurationMs = max(0, s.DurationMs)
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.done {
		return
	}
	if s.Kind == KindOther {
		t.otherMs += s.DurationMs
	}
	t.appendSpan(s)
}

// Finish calcula os totais (db, other, app), o tipo de resposta e se houve
// N+1. Depois dele o trace não muda mais (goroutine que passou do pedido não
// entra na conta), então os spans e as consultas podem ser lidos sem cópia.
func (t *Trace) Finish(route string, status int, contentType string, now time.Time) Summary {
	totalMs := t.at(now)
	t.mu.Lock()
	defer t.mu.Unlock()
	t.done = true
	if t.spans == nil {
		t.spans = []Span{}
	}
	return Summary{
		Route:        route,
		ResponseKind: responseKindOf(status, contentType),
		Status:       status,
		CapturedAt:   now,
		TotalMs:      totalMs,
		DBMs:         t.dbMs,
		AppMs:        max(0, totalMs-t.dbMs-t.otherMs),
		OtherMs:      t.otherMs,
		QueryCount:   t.queryCount,
		HasNPlusOne:  hasRepeated(t.queries),
		Spans:        t.spans,
	}
}

func hasRepeated(queries []queryTally) bool {
	for i := range queries {
		if queries[i].repeated() {
			return true
		}
	}
	return false
}

func responseKindOf(status int, contentType string) string {
	if status >= 400 {
		return "error"
	}
	if strings.Contains(strings.ToLower(contentType), "json") {
		return "json"
	}
	return "other"
}

func msSince(from, to time.Time) float64 {
	if to.Before(from) {
		return 0
	}
	return float64(to.Sub(from)) / float64(time.Millisecond)
}
