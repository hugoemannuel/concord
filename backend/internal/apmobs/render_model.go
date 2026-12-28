package apmobs

// RenderScreenRow é uma linha da tabela de telas (por tela e fase).
type RenderScreenRow struct {
	Screen        string   `json:"screen"`
	Phase         string   `json:"phase"`
	Renders       int      `json:"renders"`
	SlowRenders   int      `json:"slow_renders"`
	SlowPct       int      `json:"slow_pct"`
	TypicalMs     float64  `json:"typical_ms"`
	ProblemMs     float64  `json:"problem_ms"`
	AvgMs         float64  `json:"avg_ms"`
	AvgBaseMs     float64  `json:"avg_base_ms"`
	MemoSavedPct  int      `json:"memo_saved_pct"`
	MaxMs         float64  `json:"max_ms"`
	Popularity    int      `json:"popularity"`
	Agony         int      `json:"agony"`
	TotalMs       float64  `json:"total_ms"`
	PrevProblemMs *float64 `json:"prev_problem_ms"`
}

// RenderTotals são os números de resumo das telas num intervalo.
type RenderTotals struct {
	Renders     int     `json:"renders"`
	SlowRenders int     `json:"slow_renders"`
	SlowPct     float64 `json:"slow_pct"`
	P50Ms       float64 `json:"p50_ms"`
	P95Ms       float64 `json:"p95_ms"`
	MaxMs       float64 `json:"max_ms"`
	AvgMs       float64 `json:"avg_ms"`
}

// RenderVersionRow é uma versão do app num tipo de aparelho (sem pessoa).
type RenderVersionRow struct {
	Target     string  `json:"target"`
	AppVersion string  `json:"app_version"`
	Renders    int     `json:"renders"`
	SlowPct    float64 `json:"slow_pct"`
	P95Ms      float64 `json:"p95_ms"`
	MaxMs      float64 `json:"max_ms"`
}

// RenderOverview é a resposta de GET /api/admin/desempenho/render.
type RenderOverview struct {
	WindowInfo
	ProblemMs     float64            `json:"problem_ms"`
	TypicalMs     float64            `json:"typical_ms"`
	RendersPerMin float64            `json:"renders_per_min"`
	TotalRenders  int                `json:"total_renders"`
	Current       RenderTotals       `json:"current"`
	Previous      *RenderTotals      `json:"previous"`
	Timeline      []TimelinePoint    `json:"timeline"`
	Screens       []RenderScreenRow  `json:"screens"`
	Versions      []RenderVersionRow `json:"versions"`
}

// RenderDetail é a resposta de GET /api/admin/desempenho/render/detalhe.
type RenderDetail struct {
	WindowInfo
	Screen       string             `json:"screen"`
	Renders      int                `json:"renders"`
	SlowRenders  int                `json:"slow_renders"`
	AvgMs        float64            `json:"avg_ms"`
	AvgBaseMs    float64            `json:"avg_base_ms"`
	MemoSavedPct int                `json:"memo_saved_pct"`
	P50Ms        float64            `json:"p50_ms"`
	P95Ms        float64            `json:"p95_ms"`
	MaxMs        float64            `json:"max_ms"`
	Current      RenderTotals       `json:"current"`
	Previous     *RenderTotals      `json:"previous"`
	Timeline     []TimelinePoint    `json:"timeline"`
	Distribution []HistogramBar     `json:"distribution"`
	Versions     []RenderVersionRow `json:"versions"`
	Samples      []RenderSample     `json:"samples"`
}
