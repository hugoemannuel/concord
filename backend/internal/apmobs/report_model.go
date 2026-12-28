package apmobs

import (
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"
)

// legacyKind: as rotas não são mais separadas por tipo de resposta (o erro
// ficava numa linha à parte, sempre com 100%). O campo continua por causa do
// app antigo, que filtra por ele.
const legacyKind = "todas"

// WindowInfo diz que período e que trecho a resposta mostra.
type WindowInfo struct {
	Range         string    `json:"range"`
	Label         string    `json:"label"`
	From          time.Time `json:"from"`
	To            time.Time `json:"to"`
	BucketMinutes int       `json:"bucket_minutes"`
	Zoomed        bool      `json:"zoomed"`
}

func infoOf(w Window) WindowInfo {
	return WindowInfo{
		Range: w.Spec.Key, Label: w.Spec.Label, From: w.From, To: w.To,
		BucketMinutes: int(w.Bucket() / time.Minute), Zoomed: w.Zoomed,
	}
}

// StoredTrace é um trace representativo gravado em apm_traces.
type StoredTrace struct {
	ID           int64           `json:"id"`
	CapturedAt   time.Time       `json:"captured_at"`
	Route        string          `json:"route"`
	ResponseKind string          `json:"response_kind"`
	Status       int             `json:"status"`
	Bucket       string          `json:"bucket"`
	TotalMs      float64         `json:"total_ms"`
	DBMs         float64         `json:"db_ms"`
	AppMs        float64         `json:"app_ms"`
	OtherMs      float64         `json:"other_ms"`
	QueryCount   int             `json:"query_count"`
	HasNPlusOne  bool            `json:"has_n_plus_one"`
	Spans        []apptrace.Span `json:"spans"`
}

// TimelinePoint é um ponto dos gráficos. Minutes = minutos com medição: zero é
// "o servidor não mediu", diferente de Count zero ("mediu e não teve nada").
// P50Ms e P95Ms ficam nulos sem pedido nenhum.
type TimelinePoint struct {
	At         time.Time `json:"at"`
	P50Ms      *float64  `json:"p50_ms"`
	P95Ms      *float64  `json:"p95_ms"`
	Rate       float64   `json:"rate"`
	Count      int       `json:"count"`
	Errors     int       `json:"errors"`
	Errors5xx  int       `json:"errors_5xx"`
	DBSharePct int       `json:"db_share_pct"`
	Minutes    float64   `json:"minutes"`
}

// Series é uma linha do tempo completa (do começo ao fim, com os vazios).
type Series struct {
	From          time.Time       `json:"from"`
	To            time.Time       `json:"to"`
	BucketMinutes int             `json:"bucket_minutes"`
	Points        []TimelinePoint `json:"points"`
}

// Totals são os números de resumo de um intervalo.
type Totals struct {
	Minutes           int     `json:"minutes"`
	Requests          int     `json:"requests"`
	RequestsPerMin    float64 `json:"requests_per_min"`
	Errors5xx         int     `json:"errors_5xx"`
	Errors4xx         int     `json:"errors_4xx"`
	ErrorPct          float64 `json:"error_pct"`
	RefusedPct        float64 `json:"refused_pct"`
	AvgMs             float64 `json:"avg_ms"`
	P50Ms             float64 `json:"p50_ms"`
	P95Ms             float64 `json:"p95_ms"`
	P99Ms             float64 `json:"p99_ms"`
	MaxMs             float64 `json:"max_ms"`
	DBMsPerRequest    float64 `json:"db_ms_per_request"`
	DBSharePct        int     `json:"db_share_pct"`
	QueriesPerRequest float64 `json:"queries_per_request"`
	NPlusOnePct       float64 `json:"n_plus_one_pct"`
}

// Collection diz como anda a coleta (para explicar a tela vazia ou parada).
type Collection struct {
	FirstAt *time.Time `json:"first_at"`
	LastAt  *time.Time `json:"last_at"`
	// DetailedSince: antes disto, falha 5xx entrava como recusa e a contagem de
	// consulta repetida exagerava (ADR 0149). A tela avisa.
	DetailedSince       *time.Time `json:"detailed_since"`
	Minutes             int        `json:"minutes"`
	ExpectedMinutes     int        `json:"expected_minutes"`
	EveryMinutes        int        `json:"every_minutes"`
	DetailsEveryMinutes int        `json:"details_every_minutes"`
	RetentionDays       int        `json:"retention_days"`
}

// Summary é a resposta de GET /api/admin/desempenho/resumo.
type Summary struct {
	WindowInfo
	Period     Series          `json:"period"`
	Timeline   []TimelinePoint `json:"timeline"`
	Current    Totals          `json:"current"`
	Previous   *Totals         `json:"previous"`
	Collection Collection      `json:"collection"`
}

// HistogramBar é uma barra do histograma de distribuição de tempo de resposta.
type HistogramBar struct {
	Label string  `json:"label"`
	MinMs float64 `json:"min_ms"`
	MaxMs float64 `json:"max_ms"`
	Count int64   `json:"count"`
}

// BreakdownPct traz o percentual de tempo por camada (soma 100%).
type BreakdownPct struct {
	App   int `json:"app"`
	DB    int `json:"db"`
	Other int `json:"other"`
}

// EndpointRow é uma linha da tabela de rotas.
type EndpointRow struct {
	Route          string  `json:"route"`
	ResponseKind   string  `json:"response_kind"`
	Requests       int     `json:"requests"`
	RequestsPerMin float64 `json:"requests_per_min"`
	Errors         int     `json:"errors"`
	Errors5xx      int     `json:"errors_5xx"`
	ErrorPct       float64 `json:"error_pct"`
	TypicalMs      float64 `json:"typical_ms"`
	ProblemMs      float64 `json:"problem_ms"`
	MaxMs          float64 `json:"max_ms"`
	AvgMs          float64 `json:"avg_ms"`
	AvgQueries     float64 `json:"avg_queries"`
	DBSharePct     int     `json:"db_share_pct"`
	NPlusOnePct    int     `json:"n_plus_one_pct"`
	HasNPlusOne    bool    `json:"has_n_plus_one"`
	Popularity     int     `json:"popularity"`
	Agony          int     `json:"agony"`
	TotalMs        float64 `json:"total_ms"`
	TimeSharePct   float64 `json:"time_share_pct"`
	// PrevProblemMs é o p95 do período anterior; nulo com pouca amostra.
	PrevProblemMs *float64 `json:"prev_problem_ms"`
	PrevRequests  int      `json:"prev_requests"`
}

// EndpointsOverview é a resposta de GET /api/admin/desempenho/endpoints.
type EndpointsOverview struct {
	WindowInfo
	ProblemMs      float64         `json:"problem_ms"`
	TypicalMs      float64         `json:"typical_ms"`
	RequestsPerMin float64         `json:"requests_per_min"`
	TotalRequests  int             `json:"total_requests"`
	Timeline       []TimelinePoint `json:"timeline"`
	Endpoints      []EndpointRow   `json:"endpoints"`
}

// StatusCount é quantas respostas saíram com um status de erro.
type StatusCount struct {
	Status int `json:"status"`
	Count  int `json:"count"`
}

// EndpointDetail é a resposta de GET /api/admin/desempenho/endpoints/detalhe.
type EndpointDetail struct {
	WindowInfo
	Route        string          `json:"route"`
	ResponseKind string          `json:"response_kind"`
	Requests     int             `json:"requests"`
	Errors       int             `json:"errors"`
	AvgMs        float64         `json:"avg_ms"`
	P50Ms        float64         `json:"p50_ms"`
	P95Ms        float64         `json:"p95_ms"`
	MaxMs        float64         `json:"max_ms"`
	Breakdown    BreakdownPct    `json:"breakdown"`
	Distribution []HistogramBar  `json:"distribution"`
	Current      Totals          `json:"current"`
	Previous     *Totals         `json:"previous"`
	Timeline     []TimelinePoint `json:"timeline"`
	Statuses     []StatusCount   `json:"statuses"`
	Queries      []QueryRow      `json:"queries"`
	Traces       []StoredTrace   `json:"traces"`
}

// QueryRow é uma consulta somada no intervalo. ID em hexadecimal (o inteiro de
// 64 bits não cabe num número do JavaScript).
type QueryRow struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	SQL      string `json:"sql"`
	Requests int    `json:"requests"`
	Calls    int    `json:"calls"`
	Errors   int    `json:"errors"`
	// RepeatedRequests: pedidos em que ela se repetiu (N+1).
	RepeatedRequests int      `json:"repeated_requests"`
	MaxPerRequest    int      `json:"max_per_request"`
	TotalMs          float64  `json:"total_ms"`
	AvgMs            float64  `json:"avg_ms"`
	MaxMs            float64  `json:"max_ms"`
	DBSharePct       float64  `json:"db_share_pct"`
	RouteCount       int      `json:"route_count"`
	Routes           []string `json:"routes"`
}

// QueriesOverview é a resposta de GET /api/admin/desempenho/consultas.
type QueriesOverview struct {
	WindowInfo
	DBTotalMs float64    `json:"db_total_ms"`
	Queries   []QueryRow `json:"queries"`
}

// QueryRouteRow é uma rota que usa a consulta.
type QueryRouteRow struct {
	Route            string  `json:"route"`
	Requests         int     `json:"requests"`
	Calls            int     `json:"calls"`
	RepeatedRequests int     `json:"repeated_requests"`
	MaxPerRequest    int     `json:"max_per_request"`
	TotalMs          float64 `json:"total_ms"`
	AvgMs            float64 `json:"avg_ms"`
	MaxMs            float64 `json:"max_ms"`
}

// QueryPoint é um ponto da linha do tempo de uma consulta.
type QueryPoint struct {
	At      time.Time `json:"at"`
	Calls   int       `json:"calls"`
	TotalMs float64   `json:"total_ms"`
	AvgMs   *float64  `json:"avg_ms"`
}

// QueryDetail é a resposta de GET /api/admin/desempenho/consultas/detalhe.
type QueryDetail struct {
	WindowInfo
	QueryRow
	UsedBy   []QueryRouteRow `json:"used_by"`
	Timeline []QueryPoint    `json:"timeline"`
}
