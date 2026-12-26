package liveobs

// O motor de cada leitura da minha live (ADR 0136; migration 000301): por qual dos dois ela
// saiu, com que encoder e placa, e em que etapa os quadros se perderam. Achatados na
// amostra. Versões antigas do app não mandam: nulos.

// Os motores da live.
const (
	EngineNative   = "nativo"
	EngineChromium = "chromium"
)

// Eventos da ADR 0136.
const (
	// O motor novo falhou e o Chromium assumiu: "ao iniciar · motivo · 3 s · erro" ou "no ar · …".
	EventEngineFell = "motor_caiu"
	// O motor novo nem foi tentado (desligado, sem suporte, falhou antes...).
	EventEngineSkipped = "motor_nao_usado"
	// A sala caiu e o motor novo recomeçou a live sozinho.
	EventEngineResumed = "motor_recomecou"
	// Um encoder da placa foi tentado e recusado antes de a live ir ao ar.
	EventEncoderRefused = "encoder_recusado"
	// A placa não acompanhou: o encoder passou para o modo rápido (imagem pior).
	EventEncoderFast = "encoder_rapido"
)

// maxEncoder: "Media Foundation H.265", "ExternalEncoder (MediaFoundation...)".
const maxEncoder = 64

var engines = map[string]bool{EngineNative: true, EngineChromium: true}

type EngineSignals struct {
	Engine string `json:"engine"`
	// Encoder: o nome dele nas estatísticas; EncoderGPU: a placa que codifica (só o nativo diz).
	Encoder    string `json:"encoder"`
	EncoderGPU string `json:"encoder_gpu"`
	// SourceFPS: quadros novos/s que a tela ou o jogo entregou (nativo).
	SourceFPS *float64 `json:"source_fps"`
	// CaptureMs e ConvertMs: ms por quadro até a live pegá-lo e para convertê-lo (nativo).
	CaptureMs *float64 `json:"capture_ms"`
	ConvertMs *float64 `json:"convert_ms"`
	// DropCapture e DropEncode: quadros perdidos no intervalo, por etapa (nativo).
	DropCapture *int `json:"drop_capture"`
	DropEncode  *int `json:"drop_encode"`
	// TargetKbps: a banda pedida ao encoder (a enviada é BitrateKbps).
	TargetKbps *int `json:"target_kbps"`
}

func (e *EngineSignals) clean() {
	e.Engine = oneOf(e.Engine, engines)
	e.Encoder = cut(e.Encoder, maxEncoder)
	e.EncoderGPU = cut(e.EncoderGPU, maxText)
	e.SourceFPS = floatIn(e.SourceFPS, maxFPS)
	e.CaptureMs = floatIn(e.CaptureMs, maxMs)
	e.ConvertMs = floatIn(e.ConvertMs, maxMs)
	e.DropCapture = intIn(e.DropCapture, maxCount)
	e.DropEncode = intIn(e.DropEncode, maxCount)
	e.TargetKbps = intIn(e.TargetKbps, maxKbps)
}

// values: as colunas da migration 000301, na ordem do INSERT (texto vazio = nulo).
func (e *EngineSignals) values() []any {
	return []any{nullable(e.Engine), nullable(e.Encoder), nullable(e.EncoderGPU),
		e.SourceFPS, e.CaptureMs, e.ConvertMs, e.DropCapture, e.DropEncode, e.TargetKbps}
}
