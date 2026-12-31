package liveobs

// Os sinais da ADR 0074 no painel: tela parada descontada dos congelamentos,
// tempo até a live no ar e até o primeiro quadro, a fonte e o motor da live,
// o microfone, a saída de áudio e a câmera de quem está na call. Puro.

// staticFrameSQL: abaixo desses bytes por quadro recebido, a amostra de quem
// assiste é tela parada (só quadros de repetição); o congelamento dela ninguém
// vê. Regra a calibrar com a consulta do OBSERVABILIDADE.md.
const staticFrameSQL = "1000"

// Limites dos motivos novos.
const (
	slowLiveStartMs   = 5000.0
	slowFirstFrameMs  = 3000.0
	dspUnderrunPct    = 1.0
	playoutSynthPct   = 1.0
	minCameraFPS      = 15.0
	cameraFreezesMin  = 1.0
	dspScorePerPct    = 10.0
	camScorePerFreeze = 5.0
)

// MediaStats: os sinais da ADR 0074 de uma sessão (médias das amostras; nil = sem dado).
type MediaStats struct {
	// StaticFreezes: congelamentos das amostras de tela parada (já dentro de Freezes).
	StaticFreezes int64    `json:"static_freezes"`
	QP            *float64 `json:"qp"`
	StartMs       *float64 `json:"start_ms"`
	// SourceHeight: a maior altura da fonte; Surface: a superfície mais vista.
	SourceHeight *float64 `json:"source_height"`
	Surface      string   `json:"surface"`
	// Engine: nativo ou chromium, o que mais durou na live (ADR 0136); nas versões de
	// antes, pelo codec_escolhido ("" = sem o evento).
	Engine          string   `json:"engine"`
	DSPUnderrunPct  *float64 `json:"dsp_underrun_pct"`
	DSP             string   `json:"dsp"`
	PlayoutSynthPct *float64 `json:"playout_synth_pct"`
	CamFPS          *float64 `json:"cam_fps"`
	// CamFreezes e CamSeconds: congelamentos das câmeras recebidas e o tempo medido delas.
	CamFreezes int64   `json:"cam_freezes"`
	CamSeconds float64 `json:"cam_seconds"`
}

func (m *MediaStats) fields() []any {
	return []any{&m.StaticFreezes, &m.QP, &m.StartMs, &m.SourceHeight, &m.Surface, &m.Engine,
		&m.DSPUnderrunPct, &m.DSP, &m.PlayoutSynthPct, &m.CamFPS, &m.CamFreezes, &m.CamSeconds}
}

// seenFreezes: os congelamentos que alguém viu (sem os de tela parada).
func seenFreezes(s SessionStats) int64 { return max(0, s.Freezes-s.StaticFreezes) }

func camFreezesPerMin(s SessionStats) float64 {
	return orZero(ratePerMinute(s.CamFreezes, s.CamSeconds))
}

// slowCamera: a minha câmera saindo devagar ou as que recebo congelando.
func slowCamera(s SessionStats) bool {
	return (s.CamFPS != nil && *s.CamFPS < minCameraFPS) || camFreezesPerMin(s) >= cameraFreezesMin
}

// outputFails: a saída de áudio do PC engasga. O AudioContext do microfone toca no mesmo
// relógio dela e acusa junto (85% das leituras com engasgo, 17/12 a 31/12/2026): aí a
// culpa é da saída, não do processamento do microfone.
func outputFails(s SessionStats) bool { return ratioAtLeast(s.PlayoutSynthPct, playoutSynthPct) }

var mediaRules = []reasonRule{
	{"Demorou para entrar no ar", kindIs(KindShare, func(s SessionStats) bool { return ratioAtLeast(s.StartMs, slowLiveStartMs) })},
	{"Primeiro quadro demorou", kindIs(KindWatch, func(s SessionStats) bool { return ratioAtLeast(s.StartMs, slowFirstFrameMs) })},
	{"Processamento do microfone engasga (PC de quem fala)", kindIs(KindCall, func(s SessionStats) bool {
		return ratioAtLeast(s.DSPUnderrunPct, dspUnderrunPct) && !outputFails(s)
	})},
	{"Saída de áudio do PC falha (não é a rede)", kindIs(KindCall, outputFails)},
	{"Câmera travando ou lenta", kindIs(KindCall, slowCamera)},
}

// mediaCallScore: o microfone ou a saída de áudio, o que for pior (é o mesmo engasgo
// medido duas vezes; 1% ≈ um minuto de voz ruim), e a câmera.
func mediaCallScore(s SessionStats) float64 {
	return max(orZero(s.DSPUnderrunPct), orZero(s.PlayoutSynthPct))*dspScorePerPct +
		camFreezesPerMin(s)*camScorePerFreeze
}
