package liveobs

import (
	"cmp"
	"slices"
	"strings"
	"time"
)

// Motor novo × Chromium (ADR 0136), só das lives do app no Windows: quantas caíram, quanto
// do fps escolhido chegou e onde os quadros se perderam, por motor, encoder, placa e
// versão. Puro: quem lê o banco é o report_engine_repository.go.

// gapReasons: como foi cada segundo medido, na ordem de EngineUse.Gaps (engineGapSQL).
var gapReasons = [...]string{"ok", "parada", "fonte", "captura", "encoder", "rede", "outro"}

type gaps [len(gapReasons)]float64

// EngineUse: o que uma live fez num motor (a que caiu para o Chromium tem duas).
type EngineUse struct {
	LiveID, UserID, Version, GPU string
	// Fell: o detalhe do primeiro motor_caiu dela ("" = não caiu).
	Fell                        string
	Engine, Encoder, EncoderGPU string
	Seconds                     float64
	// MovingSeconds: com a fonte entregando quadros; RatioSeconds: eles × (fps ÷ escolhido).
	MovingSeconds, RatioSeconds            float64
	Gaps                                   gaps
	StartMs, CodecMs, CaptureMs, ConvertMs *float64
	// SentRatio: a banda enviada ÷ a pedida ao encoder.
	SentRatio                       *float64
	Frames, DropCapture, DropEncode float64
}

// EngineRow: as lives de um grupo num motor.
type EngineRow struct {
	Engine string `json:"engine"`
	Key    string `json:"key"`
	// Lives e People: as que tentaram este motor; Falls: as que ele não segurou.
	Lives  int `json:"lives"`
	People int `json:"people"`
	Falls  int `json:"falls"`
	// FPSRatio: fps entregue ÷ escolhido, sem a tela parada nem a fonte lenta.
	FPSRatio *float64 `json:"fps_ratio"`
	// StartMs: a mediana; os outros tempos, a média por quadro.
	StartMs   *float64 `json:"start_ms"`
	CodecMs   *float64 `json:"codec_ms"`
	CaptureMs *float64 `json:"capture_ms"`
	ConvertMs *float64 `json:"convert_ms"`
	// Drop*Ratio: fração dos quadros perdida em cada etapa (só o nativo conta).
	DropCaptureRatio *float64 `json:"drop_capture_ratio"`
	DropEncodeRatio  *float64 `json:"drop_encode_ratio"`
	SentRatio        *float64 `json:"sent_ratio"`
	// Gaps: a fração do tempo medido em cada um dos gapReasons.
	Gaps map[string]float64 `json:"gaps"`
}

// EngineNote: quantas lives e pessoas tiveram o mesmo motivo (What: quando ou qual encoder).
type EngineNote struct {
	Type   string `json:"type"`
	What   string `json:"what"`
	Reason string `json:"reason"`
	Lives  int    `json:"lives"`
	People int    `json:"people"`
}

type EngineReport struct {
	From     time.Time    `json:"from"`
	To       time.Time    `json:"to"`
	Engines  []EngineRow  `json:"engines"`
	Encoders []EngineRow  `json:"encoders"`
	GPUs     []EngineRow  `json:"gpus"`
	Versions []EngineRow  `json:"versions"`
	Notes    []EngineNote `json:"notes"`
}

// weighted: média com peso (o tempo de cada live).
type weighted struct{ sum, weight float64 }

func (w *weighted) add(v *float64, weight float64) {
	if v != nil && weight > 0 {
		w.sum += *v * weight
		w.weight += weight
	}
}

func (w weighted) value() *float64 { return ratioOf(w.sum, w.weight) }

func ratioOf(part, whole float64) *float64 {
	if whole <= 0 {
		return nil
	}
	v := part / whole
	return &v
}

type engineGroup struct {
	lives, people, falls          map[string]bool
	starts                        []float64
	codec, capture, convert, sent weighted
	moving, ratio                 float64
	frames, dropCapture, dropCode float64
	gaps                          gaps
}

func newEngineGroup() *engineGroup {
	return &engineGroup{lives: map[string]bool{}, people: map[string]bool{}, falls: map[string]bool{}}
}

func (g *engineGroup) tried(u EngineUse) {
	g.lives[u.LiveID] = true
	g.people[u.UserID] = true
}

func (g *engineGroup) measure(u EngineUse) {
	if u.StartMs != nil {
		g.starts = append(g.starts, *u.StartMs)
	}
	g.codec.add(u.CodecMs, u.Seconds)
	g.capture.add(u.CaptureMs, u.Seconds)
	g.convert.add(u.ConvertMs, u.Seconds)
	g.sent.add(u.SentRatio, u.Seconds)
	g.moving += u.MovingSeconds
	g.ratio += u.RatioSeconds
	g.frames += u.Frames
	g.dropCapture += u.DropCapture
	g.dropCode += u.DropEncode
	for i, seconds := range u.Gaps {
		g.gaps[i] += seconds
	}
}

func (g *engineGroup) row(engine, key string) EngineRow {
	row := EngineRow{Engine: engine, Key: key, Lives: len(g.lives), People: len(g.people), Falls: len(g.falls),
		FPSRatio: ratioOf(g.ratio, g.moving), StartMs: median(g.starts),
		CodecMs: g.codec.value(), CaptureMs: g.capture.value(), ConvertMs: g.convert.value(), SentRatio: g.sent.value(),
		DropCaptureRatio: ratioOf(g.dropCapture, g.frames), DropEncodeRatio: ratioOf(g.dropCode, g.frames),
		Gaps: map[string]float64{}}
	var total float64
	for _, seconds := range g.gaps {
		total += seconds
	}
	for i, reason := range gapReasons {
		if share := ratioOf(g.gaps[i], total); share != nil {
			row.Gaps[reason] = *share
		}
	}
	return row
}

func median(values []float64) *float64 {
	if len(values) == 0 {
		return nil
	}
	sorted := slices.Sorted(slices.Values(values))
	mid := len(sorted) / 2
	v := sorted[mid]
	if len(sorted)%2 == 0 {
		v = (sorted[mid-1] + sorted[mid]) / 2
	}
	return &v
}

// engineRows agrupa por motor e key ("" = a live não entra).
func engineRows(uses []EngineUse, key func(EngineUse) (string, bool)) []EngineRow {
	type id struct{ engine, key string }
	groups := map[id]*engineGroup{}
	group := func(engine, key string) *engineGroup {
		at := id{engine, key}
		if groups[at] == nil {
			groups[at] = newEngineGroup()
		}
		return groups[at]
	}
	for _, u := range uses {
		k, ok := key(u)
		if !ok {
			continue
		}
		g := group(u.Engine, k)
		g.tried(u)
		g.measure(u)
		// Caiu antes de ter uma leitura no motor novo: ele foi tentado do mesmo jeito.
		if u.Fell != "" {
			native := group(EngineNative, k)
			native.tried(u)
			native.falls[u.LiveID] = true
		}
	}
	rows := []EngineRow{}
	for at, g := range groups {
		rows = append(rows, g.row(at.engine, at.key))
	}
	slices.SortFunc(rows, func(a, b EngineRow) int {
		return cmp.Or(cmp.Compare(b.Lives, a.Lives), cmp.Compare(a.Key, b.Key), cmp.Compare(b.Engine, a.Engine))
	})
	return rows
}

// maxEngineRows: teto das linhas por encoder, placa e versão.
const maxEngineRows = 30

func topRows(rows []EngineRow) []EngineRow { return rows[:min(len(rows), maxEngineRows)] }

func engineReport(uses []EngineUse) EngineReport {
	by := func(pick func(EngineUse) string) []EngineRow {
		return engineRows(uses, func(u EngineUse) (string, bool) { return cmp.Or(pick(u), unknownKey), true })
	}
	return EngineReport{
		Engines:  engineRows(uses, func(EngineUse) (string, bool) { return "", true }),
		Encoders: topRows(encoderRows(uses)),
		GPUs:     topRows(by(func(u EngineUse) string { return gpuName(u.GPU) })),
		Versions: topRows(by(func(u EngineUse) string { return u.Version })),
	}
}

// gpuName: "ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 (0x2484) Direct3D11 …, D3D11-31.0…)" vira
// "NVIDIA GeForce RTX 3070": sem o driver, a mesma placa é uma linha só.
func gpuName(renderer string) string {
	parts := strings.Split(renderer, ", ")
	if !strings.HasPrefix(renderer, "ANGLE (") || len(parts) < 2 {
		return renderer
	}
	name, _, _ := strings.Cut(parts[1], " Direct3D")
	name, _, _ = strings.Cut(name, " (0x")
	return name
}

// encoderRows: por encoder e, no nativo, a placa que codificou. Quem caiu antes de ter um
// encoder não entra: não se sabe qual seria.
func encoderRows(uses []EngineUse) []EngineRow {
	return engineRows(uses, func(u EngineUse) (string, bool) {
		if u.EncoderGPU == "" {
			return u.Encoder, u.Encoder != "" && u.Fell == ""
		}
		return u.Encoder + " · " + u.EncoderGPU, u.Encoder != ""
	})
}
