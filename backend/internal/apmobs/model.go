// Package apmobs guarda e serve métricas de queries SQL e renderização React
// para a aba Desempenho do painel do time (docs/adr/0143 e docs/adr/0149).
package apmobs

import (
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"
)

// EndpointWindow é uma linha de apm_endpoint_windows.
type EndpointWindow struct {
	WindowAt time.Time
	apptrace.EndpointStat
}

// MinuteRow é uma linha de apm_minutes: a soma de todas as rotas no minuto. É
// gravada mesmo sem pedido nenhum, para a tela saber que houve medição.
type MinuteRow struct {
	WindowAt time.Time
	apptrace.EndpointStat
}

// QueryWindow é uma linha de apm_query_windows (e o texto em apm_queries).
type QueryWindow struct {
	WindowAt time.Time
	apptrace.QueryStat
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

// RenderWindow é uma linha de apm_render_windows. Target e AppVersion vão para
// apm_render_versions, por hora.
type RenderWindow struct {
	WindowAt    time.Time
	Screen      string
	Phase       string
	Target      string
	AppVersion  string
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
