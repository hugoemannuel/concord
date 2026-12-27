// Package apmobs guarda e serve métricas de queries SQL e renderização React
// para a aba Desempenho do painel do time (docs/adr/0143-observabilidade-de-queries-e-render.md).
package apmobs

import (
	"errors"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"
)

var (
	// ErrInvalidRange indica parâmetro range desconhecido.
	ErrInvalidRange = errors.New("período inválido")
	// ErrInvalidInput indica payload ou query inválida.
	ErrInvalidInput = errors.New("dados inválidos")
)

// RangeSpec define a janela e o passo da série temporal para cada atalho do painel.
type RangeSpec struct {
	Key    string
	Label  string
	Span   time.Duration
	Bucket time.Duration
}

var rangeSpecs = map[string]RangeSpec{
	"5m":  {Key: "5m", Label: "Últimos 5 minutos", Span: 5 * time.Minute, Bucket: time.Minute},
	"30m": {Key: "30m", Label: "Últimos 30 minutos", Span: 30 * time.Minute, Bucket: time.Minute},
	"6h":  {Key: "6h", Label: "Últimas 6 horas", Span: 6 * time.Hour, Bucket: 5 * time.Minute},
	"24h": {Key: "24h", Label: "Últimas 24 horas", Span: 24 * time.Hour, Bucket: 15 * time.Minute},
	"3d":  {Key: "3d", Label: "Últimos 3 dias", Span: 3 * 24 * time.Hour, Bucket: 30 * time.Minute},
	"7d":  {Key: "7d", Label: "Últimos 7 dias", Span: 7 * 24 * time.Hour, Bucket: time.Hour},
	"14d": {Key: "14d", Label: "Últimos 14 dias", Span: 14 * 24 * time.Hour, Bucket: 2 * time.Hour},
}

// ParseRange devolve o RangeSpec correspondente (padrão: 6h).
func ParseRange(raw string) (RangeSpec, error) {
	if raw == "" {
		return rangeSpecs["6h"], nil
	}
	spec, ok := rangeSpecs[raw]
	if !ok {
		return RangeSpec{}, ErrInvalidRange
	}
	return spec, nil
}

// EndpointWindow é uma linha de apm_endpoint_windows.
type EndpointWindow struct {
	WindowAt         time.Time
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

// TimelinePoint é um ponto da série temporal superior do painel estilo Skylight.
type TimelinePoint struct {
	At      time.Time `json:"at"`
	P50Ms   float64   `json:"p50_ms"`
	P95Ms   float64   `json:"p95_ms"`
	Rate    float64   `json:"rate"`
	Count   int       `json:"count"`
	Errors  int       `json:"errors"`
	Minutes float64   `json:"minutes"`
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

// EndpointRow é uma linha da tabela "Endpoints" no estilo Skylight.
type EndpointRow struct {
	Route        string  `json:"route"`
	ResponseKind string  `json:"response_kind"`
	Requests     int     `json:"requests"`
	Errors       int     `json:"errors"`
	TypicalMs    float64 `json:"typical_ms"`
	ProblemMs    float64 `json:"problem_ms"`
	MaxMs        float64 `json:"max_ms"`
	AvgMs        float64 `json:"avg_ms"`
	AvgQueries   float64 `json:"avg_queries"`
	DBSharePct   int     `json:"db_share_pct"`
	NPlusOnePct  int     `json:"n_plus_one_pct"`
	HasNPlusOne  bool    `json:"has_n_plus_one"`
	Popularity   int     `json:"popularity"`
	Agony        int     `json:"agony"`
	TotalMs      float64 `json:"total_ms"`
}

// EndpointsOverview é a resposta de GET /api/admin/desempenho/endpoints.
type EndpointsOverview struct {
	Range          string          `json:"range"`
	Label          string          `json:"label"`
	From           time.Time       `json:"from"`
	To             time.Time       `json:"to"`
	BucketMinutes  int             `json:"bucket_minutes"`
	ProblemMs      float64         `json:"problem_ms"`
	TypicalMs      float64         `json:"typical_ms"`
	RequestsPerMin float64         `json:"requests_per_min"`
	TotalRequests  int             `json:"total_requests"`
	Timeline       []TimelinePoint `json:"timeline"`
	Endpoints      []EndpointRow   `json:"endpoints"`
}

// EndpointDetail é a resposta de GET /api/admin/desempenho/endpoints/detalhe.
type EndpointDetail struct {
	Range        string         `json:"range"`
	Route        string         `json:"route"`
	ResponseKind string         `json:"response_kind"`
	Requests     int            `json:"requests"`
	Errors       int            `json:"errors"`
	AvgMs        float64        `json:"avg_ms"`
	P50Ms        float64        `json:"p50_ms"`
	P95Ms        float64        `json:"p95_ms"`
	MaxMs        float64        `json:"max_ms"`
	Breakdown    BreakdownPct   `json:"breakdown"`
	Distribution []HistogramBar `json:"distribution"`
	Traces       []StoredTrace  `json:"traces"`
}

// RenderWindowInput é um agregado enviado pelo frontend via POST /api/obs/render.
type RenderWindowInput struct {
	Screen      string  `json:"screen"`
	Phase       string  `json:"phase"`
	Renders     int     `json:"renders"`
	SlowRenders int     `json:"slow_renders"`
	TotalMs     float64 `json:"total_ms"`
	BaseTotalMs float64 `json:"base_total_ms"`
	MaxMs       float64 `json:"max_ms"`
	Buckets     []int64 `json:"buckets"`
}

// RenderSampleInput é uma amostra representativa/lenta enviada pelo frontend.
type RenderSampleInput struct {
	Screen       string  `json:"screen"`
	Phase        string  `json:"phase"`
	ActualMs     float64 `json:"actual_ms"`
	BaseMs       float64 `json:"base_ms"`
	RoutePattern string  `json:"route_pattern"`
}

// RenderBatchInput é o corpo de POST /api/obs/render.
type RenderBatchInput struct {
	SessionID  string              `json:"session_id"`
	Target     string              `json:"target"`
	AppVersion string              `json:"app_version"`
	Windows    []RenderWindowInput `json:"windows"`
	Samples    []RenderSampleInput `json:"samples"`
}

// RenderWindow é uma linha de apm_render_windows.
type RenderWindow struct {
	WindowAt    time.Time
	Screen      string
	Phase       string
	Renders     int
	SlowRenders int
	TotalMs     float64
	BaseTotalMs float64
	MaxMs       float64
	Buckets     []int64
}

// RenderSample é uma amostra salva em apm_render_samples.
type RenderSample struct {
	ID           int64     `json:"id"`
	CapturedAt   time.Time `json:"captured_at"`
	Screen       string    `json:"screen"`
	Phase        string    `json:"phase"`
	ActualMs     float64   `json:"actual_ms"`
	BaseMs       float64   `json:"base_ms"`
	RoutePattern string    `json:"route_pattern"`
	Target       string    `json:"target"`
	AppVersion   string    `json:"app_version"`
}

// RenderScreenRow é uma linha da tabela de renderizações React.
type RenderScreenRow struct {
	Screen       string  `json:"screen"`
	Phase        string  `json:"phase"`
	Renders      int     `json:"renders"`
	SlowRenders  int     `json:"slow_renders"`
	SlowPct      int     `json:"slow_pct"`
	TypicalMs    float64 `json:"typical_ms"`
	ProblemMs    float64 `json:"problem_ms"`
	AvgMs        float64 `json:"avg_ms"`
	AvgBaseMs    float64 `json:"avg_base_ms"`
	MemoSavedPct int     `json:"memo_saved_pct"`
	MaxMs        float64 `json:"max_ms"`
	Popularity   int     `json:"popularity"`
	Agony        int     `json:"agony"`
	TotalMs      float64 `json:"total_ms"`
}

// RenderOverview é a resposta de GET /api/admin/desempenho/render.
type RenderOverview struct {
	Range         string            `json:"range"`
	Label         string            `json:"label"`
	From          time.Time         `json:"from"`
	To            time.Time         `json:"to"`
	BucketMinutes int               `json:"bucket_minutes"`
	ProblemMs     float64           `json:"problem_ms"`
	TypicalMs     float64           `json:"typical_ms"`
	RendersPerMin float64           `json:"renders_per_min"`
	TotalRenders  int               `json:"total_renders"`
	Timeline      []TimelinePoint   `json:"timeline"`
	Screens       []RenderScreenRow `json:"screens"`
}

// RenderDetail é a resposta de GET /api/admin/desempenho/render/detalhe.
type RenderDetail struct {
	Range        string         `json:"range"`
	Screen       string         `json:"screen"`
	Renders      int            `json:"renders"`
	SlowRenders  int            `json:"slow_renders"`
	AvgMs        float64        `json:"avg_ms"`
	AvgBaseMs    float64        `json:"avg_base_ms"`
	MemoSavedPct int            `json:"memo_saved_pct"`
	P50Ms        float64        `json:"p50_ms"`
	P95Ms        float64        `json:"p95_ms"`
	MaxMs        float64        `json:"max_ms"`
	Distribution []HistogramBar `json:"distribution"`
	Samples      []RenderSample `json:"samples"`
}
