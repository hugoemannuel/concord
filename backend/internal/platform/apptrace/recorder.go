package apptrace

import (
	"cmp"
	"net/http"
	"slices"
	"sync"
	"time"

	"gin-quickstart/backend/internal/platform/clientwait"
	"gin-quickstart/backend/internal/platform/httpmetrics"

	"github.com/gin-gonic/gin"
)

// NoRoute é o rótulo usado para pedidos que não casaram com rota registrada.
const NoRoute = "(sem rota)"

// OtherRoutes é a soma das rotas que passaram do teto de cada minuto.
const OtherRoutes = httpmetrics.OtherRoutes

// Config configura o middleware de rastreio.
type Config struct {
	Skip func(c *gin.Context) bool
}

// EndpointStat representa os dados agregados de um par (rota, response_kind).
type EndpointStat struct {
	Route        string
	ResponseKind string
	Requests     int
	// Errors: toda resposta 4xx ou 5xx; Errors5xx: só as falhas do servidor.
	Errors           int
	Errors5xx        int
	Statuses         map[int]int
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

// Minute é tudo o que terminou desde o TakeMinute anterior: a soma de todas as
// rotas e as rotas que valem a pena guardar.
type Minute struct {
	Total     EndpointStat
	Endpoints []EndpointStat
}

type routeKey struct {
	route string
	kind  string
}

type endpointAcc struct {
	hist             *Histogram
	errors           int
	statuses         map[int]int
	dbMs             float64
	appMs            float64
	otherMs          float64
	queryCount       int
	nPlusOneRequests int
}

// Recorder coleta métricas de endpoint, consultas e traces representativos em memória.
type Recorder struct {
	cfg       Config
	mu        sync.Mutex
	endpoints map[routeKey]*endpointAcc
	traces    map[routeKey]*traceSlot
	queries   map[queryKey]*queryAcc
}

// NewRecorder cria um coletor em memória.
func NewRecorder(cfg Config) *Recorder {
	return &Recorder{
		cfg:       cfg,
		endpoints: map[routeKey]*endpointAcc{},
		traces:    map[routeKey]*traceSlot{},
		queries:   map[queryKey]*queryAcc{},
	}
}

// Middleware injeta o Trace no contexto do pedido e registra o resultado.
// Precisa ficar depois do gin.Recovery: vê o panic, conta como falha e relança.
func (r *Recorder) Middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		if r.cfg.Skip != nil && r.cfg.Skip(c) {
			c.Next()
			return
		}
		r.request(c)
	}
}

func (r *Recorder) request(c *gin.Context) {
	tr := NewTrace(time.Now())
	tr.waits = clientwait.Of(c)
	c.Request = c.Request.WithContext(WithTrace(c.Request.Context(), tr))
	defer func() {
		if p := recover(); p != nil {
			r.finish(c, tr, statusOfPanic(c, p))
			panic(p)
		}
	}()
	c.Next()
	r.finish(c, tr, c.Writer.Status())
}

// statusOfPanic: conexão cortada pelo cliente fica com o status que já saiu.
func statusOfPanic(c *gin.Context, p any) int {
	if httpmetrics.BrokenConnection(p) {
		return c.Writer.Status()
	}
	return http.StatusInternalServerError
}

func (r *Recorder) finish(c *gin.Context, tr *Trace, status int) {
	s := tr.Finish(routeOf(c), status, c.Writer.Header().Get("Content-Type"), time.Now())
	r.record(s, tr.queries)
}

func routeOf(c *gin.Context) string {
	if c.FullPath() == "" {
		return NoRoute
	}
	return c.Request.Method + " " + c.FullPath()
}

func (r *Recorder) record(s Summary, queries []queryTally) {
	key := routeKey{route: s.Route, kind: s.ResponseKind}
	r.mu.Lock()
	defer r.mu.Unlock()
	acc := r.endpoints[key]
	if acc == nil {
		acc = &endpointAcc{hist: NewHistogram(Bounds)}
		r.endpoints[key] = acc
	}
	acc.add(s)
	r.storeRepresentative(key, s, acc.hist.Quantile(0.5))
	r.recordQueries(s.Route, queries)
}

func (a *endpointAcc) add(s Summary) {
	a.hist.Observe(s.TotalMs)
	if s.Status >= http.StatusBadRequest {
		a.errors++
		if a.statuses == nil {
			a.statuses = map[int]int{}
		}
		a.statuses[s.Status]++
	}
	a.dbMs += s.DBMs
	a.appMs += s.AppMs
	a.otherMs += s.OtherMs
	a.queryCount += s.QueryCount
	if s.HasNPlusOne {
		a.nPlusOneRequests++
	}
}

func (a *endpointAcc) stat(key routeKey) EndpointStat {
	return EndpointStat{
		Route:            key.route,
		ResponseKind:     key.kind,
		Requests:         int(a.hist.Count()),
		Errors:           a.errors,
		Errors5xx:        serverErrors(a.statuses),
		Statuses:         a.statuses,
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
	}
}

func serverErrors(statuses map[int]int) int {
	n := 0
	for status, count := range statuses {
		if status >= http.StatusInternalServerError {
			n += count
		}
	}
	return n
}

// TakeMinute devolve o total e até limit rotas, e zera a janela. Rota com
// falha entra na frente (não perde a vaga para as mais usadas); depois, as que
// gastaram mais tempo. As que ficaram de fora vão somadas em OtherRoutes.
func (r *Recorder) TakeMinute(limit int) Minute {
	r.mu.Lock()
	accMap := r.endpoints
	r.endpoints = map[routeKey]*endpointAcc{}
	r.mu.Unlock()

	m := Minute{Total: emptyStat(), Endpoints: make([]EndpointStat, 0, len(accMap))}
	for key, a := range accMap {
		stat := a.stat(key)
		m.Total.merge(stat)
		m.Endpoints = append(m.Endpoints, stat)
	}
	slices.SortFunc(m.Endpoints, func(a, b EndpointStat) int {
		return cmp.Or(cmp.Compare(b.Errors5xx, a.Errors5xx), cmp.Compare(b.TotalMs, a.TotalMs), cmp.Compare(a.Route, b.Route))
	})
	m.Endpoints = foldRest(m.Endpoints, limit)
	return m
}

func emptyStat() EndpointStat { return EndpointStat{Buckets: make([]int64, len(Bounds)+1)} }

// foldRest soma numa linha só o que passou de limit.
func foldRest(stats []EndpointStat, limit int) []EndpointStat {
	if len(stats) <= limit {
		return stats
	}
	rest := emptyStat()
	for _, s := range stats[limit:] {
		rest.merge(s)
	}
	rest.Route, rest.ResponseKind = OtherRoutes, "other"
	rest.P50Ms = QuantileFromCounts(rest.Buckets, Bounds, rest.MaxMs, 0.50)
	rest.P95Ms = QuantileFromCounts(rest.Buckets, Bounds, rest.MaxMs, 0.95)
	return append(stats[:limit], rest)
}

func (e *EndpointStat) merge(o EndpointStat) {
	e.Requests += o.Requests
	e.Errors += o.Errors
	e.Errors5xx += o.Errors5xx
	e.TotalMs += o.TotalMs
	e.DBMs += o.DBMs
	e.AppMs += o.AppMs
	e.OtherMs += o.OtherMs
	e.QueryCount += o.QueryCount
	e.NPlusOneRequests += o.NPlusOneRequests
	e.MaxMs = max(e.MaxMs, o.MaxMs)
	e.Buckets = MergeCounts(e.Buckets, o.Buckets)
	for status, n := range o.Statuses {
		if e.Statuses == nil {
			e.Statuses = map[int]int{}
		}
		e.Statuses[status] += n
	}
}
