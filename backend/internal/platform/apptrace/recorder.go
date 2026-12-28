package apptrace

import (
	"cmp"
	"slices"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

// NoRoute é o rótulo usado para pedidos que não casaram com rota registrada.
const NoRoute = "(sem rota)"

// Config configura o middleware de rastreio.
type Config struct {
	Skip func(c *gin.Context) bool
}

// EndpointStat representa os dados agregados de um par (rota, response_kind).
type EndpointStat struct {
	Route            string
	ResponseKind     string
	Requests         int
	Errors           int
	TotalMs          float64
	DBMs             float64
	AppMs            float64
	OtherMs          float64
	QueryCount       int
	NPlusOneRequests int
	P50Ms            float64
	P95Ms            float64
	MaxMs            float64
	Buckets          []int64
}

// RepresentativeTrace é um trace salvo por balde (fast, typical ou slow).
type RepresentativeTrace struct {
	Bucket string
	Summary
}

type routeKey struct {
	route string
	kind  string
}

type endpointAcc struct {
	hist             *Histogram
	errors           int
	dbMs             float64
	appMs            float64
	otherMs          float64
	queryCount       int
	nPlusOneRequests int
}

type traceSlot struct {
	fast    *Summary
	typical *Summary
	slow    *Summary
}

// Recorder coleta métricas de endpoint e traces representativos em memória.
type Recorder struct {
	cfg       Config
	mu        sync.Mutex
	endpoints map[routeKey]*endpointAcc
	traces    map[routeKey]*traceSlot
}

// NewRecorder cria um coletor em memória.
func NewRecorder(cfg Config) *Recorder {
	return &Recorder{
		cfg:       cfg,
		endpoints: map[routeKey]*endpointAcc{},
		traces:    map[routeKey]*traceSlot{},
	}
}

// Middleware injeta o Trace no contexto do pedido e registra o resultado.
func (r *Recorder) Middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		if r.cfg.Skip != nil && r.cfg.Skip(c) {
			c.Next()
			return
		}
		tr := NewTrace(time.Now())
		c.Request = c.Request.WithContext(WithTrace(c.Request.Context(), tr))
		c.Next()
		route := routeOf(c)
		summary := tr.Finish(route, c.Writer.Status(), c.Writer.Header().Get("Content-Type"), time.Now())
		r.record(summary)
	}
}

func routeOf(c *gin.Context) string {
	if c.FullPath() == "" {
		return NoRoute
	}
	return c.Request.Method + " " + c.FullPath()
}

func (r *Recorder) record(s Summary) {
	key := routeKey{route: s.Route, kind: s.ResponseKind}
	r.mu.Lock()
	defer r.mu.Unlock()
	acc := r.endpoints[key]
	if acc == nil {
		acc = &endpointAcc{hist: NewHistogram(Bounds)}
		r.endpoints[key] = acc
	}
	acc.hist.Observe(s.TotalMs)
	if s.Status >= 400 {
		acc.errors++
	}
	acc.dbMs += s.DBMs
	acc.appMs += s.AppMs
	acc.otherMs += s.OtherMs
	acc.queryCount += s.QueryCount
	if s.HasNPlusOne {
		acc.nPlusOneRequests++
	}
	r.storeRepresentative(key, s)
}

func (r *Recorder) storeRepresentative(key routeKey, s Summary) {
	slot := r.traces[key]
	if slot == nil {
		slot = &traceSlot{}
		r.traces[key] = slot
	}
	cp := s
	if slot.fast == nil || s.TotalMs < slot.fast.TotalMs {
		slot.fast = &cp
	}
	if slot.slow == nil || s.TotalMs > slot.slow.TotalMs {
		slot.slow = &cp
	}
	// Guarda sempre a amostra mais próxima de um valor típico (ou a primeira).
	if slot.typical == nil || (slot.fast != slot.typical && slot.slow != slot.typical) {
		slot.typical = &cp
	}
}

// TakeEndpoints devolve até limit rotas (ordenadas por tempo total) e zera a janela.
func (r *Recorder) TakeEndpoints(limit int) []EndpointStat {
	r.mu.Lock()
	accMap := r.endpoints
	r.endpoints = map[routeKey]*endpointAcc{}
	r.mu.Unlock()

	out := make([]EndpointStat, 0, len(accMap))
	for key, a := range accMap {
		out = append(out, EndpointStat{
			Route:            key.route,
			ResponseKind:     key.kind,
			Requests:         int(a.hist.Count()),
			Errors:           a.errors,
			TotalMs:          a.hist.TotalMs(),
			DBMs:             a.dbMs,
			AppMs:            a.appMs,
			OtherMs:          a.otherMs,
			QueryCount:       a.queryCount,
			NPlusOneRequests: a.nPlusOneRequests,
			P50Ms:            a.hist.Quantile(0.50),
			P95Ms:            a.hist.Quantile(0.95),
			MaxMs:            a.hist.Max(),
			Buckets:          a.hist.Counts(),
		})
	}
	slices.SortFunc(out, func(a, b EndpointStat) int {
		return cmp.Or(cmp.Compare(b.TotalMs, a.TotalMs), cmp.Compare(b.Requests, a.Requests), cmp.Compare(a.Route, b.Route))
	})
	return out[:min(limit, len(out))]
}

// TakeTraces devolve até limit traces representativos e limpa o buffer.
func (r *Recorder) TakeTraces(limit int) []RepresentativeTrace {
	r.mu.Lock()
	slotMap := r.traces
	r.traces = map[routeKey]*traceSlot{}
	r.mu.Unlock()

	out := collectSlots(slotMap)
	slices.SortFunc(out, func(a, b RepresentativeTrace) int {
		return cmp.Or(cmp.Compare(b.TotalMs, a.TotalMs), cmp.Compare(a.Route, b.Route))
	})
	return out[:min(limit, len(out))]
}

func collectSlots(slotMap map[routeKey]*traceSlot) []RepresentativeTrace {
	out := make([]RepresentativeTrace, 0, len(slotMap)*3)
	for _, slot := range slotMap {
		if slot.slow != nil {
			out = append(out, RepresentativeTrace{Bucket: "slow", Summary: *slot.slow})
		}
		if slot.typical != nil && slot.typical != slot.slow && slot.typical != slot.fast {
			out = append(out, RepresentativeTrace{Bucket: "typical", Summary: *slot.typical})
		}
		if slot.fast != nil && slot.fast != slot.slow {
			out = append(out, RepresentativeTrace{Bucket: "fast", Summary: *slot.fast})
		}
	}
	return out
}
