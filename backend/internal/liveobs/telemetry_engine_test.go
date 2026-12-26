package liveobs

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"
)

// Os sinais da ADR 0136 chegam achatados na amostra e ficam dentro dos limites.
func TestValidateReportLimitaOsSinaisDoMotor(t *testing.T) {
	r := validReport()
	raw := `{"seconds":20,"engine":"nativo","encoder":"` + strings.Repeat("x", 80) + `","encoder_gpu":"NVIDIA GeForce RTX 4070",
		"source_fps":900,"capture_ms":3.5,"convert_ms":-1,"drop_capture":-3,"drop_encode":12,"target_kbps":999999}`
	r.Sample = &Sample{}
	if err := json.Unmarshal([]byte(raw), r.Sample); err != nil {
		t.Fatal(err)
	}
	r.Events = []Event{{Type: EventEngineFell}, {Type: EventEngineSkipped}, {Type: EventEngineResumed},
		{Type: EventEncoderRefused}, {Type: EventEncoderFast}}
	if err := r.Validate(); err != nil {
		t.Fatal(err)
	}
	s := r.Sample
	checks := []struct {
		name string
		ok   bool
	}{
		{"motor da lista", s.Engine == EngineNative},
		{"encoder cortado", len(s.Encoder) == maxEncoder},
		{"placa fica", s.EncoderGPU == "NVIDIA GeForce RTX 4070"},
		{"fps da fonte no teto", *s.SourceFPS == maxFPS},
		{"espera da captura fica", *s.CaptureMs == 3.5},
		{"tempo negativo vira vazio", s.ConvertMs == nil},
		{"perda negativa vira vazio", s.DropCapture == nil},
		{"perda no encoder fica", *s.DropEncode == 12},
		{"banda no teto", *s.TargetKbps == maxKbps},
		{"eventos do motor aceitos", len(r.Events) == 5},
	}
	for _, c := range checks {
		if !c.ok {
			t.Errorf("%s: %+v %v", c.name, s.EngineSignals, r.Events)
		}
	}
	r.Sample.Engine = "outro"
	if err := r.Validate(); err != nil || r.Sample.Engine != "" {
		t.Errorf("motor fora da lista ficou: %q %v", r.Sample.Engine, err)
	}
}

// Versão antiga do app (sem os campos novos): tudo nulo, nada recusado.
func TestTelemetryRepositoryGravaOsSinaisDoMotor(t *testing.T) {
	db := newTelemetryDB(t)
	ctx := context.Background()
	share := Report{SessionID: sessionA, Kind: KindShare, Sample: &Sample{Seconds: 20, EngineSignals: EngineSignals{
		Engine: EngineNative, Encoder: "NVENC H.265", EncoderGPU: "RTX 4070", SourceFPS: fp(60), CaptureMs: fp(1.5),
		ConvertMs: fp(0.5), DropCapture: intp(1), DropEncode: intp(2), TargetKbps: intp(18_000),
	}}}
	old := Report{SessionID: sessionB, Kind: KindShare, Sample: &Sample{Seconds: 20}}
	if err := NewTelemetryRepository(db).SaveAll(ctx, userAna, []Report{share, old}); err != nil {
		t.Fatal(err)
	}
	if n := count(t, db, `SELECT count(*) FROM live_samples WHERE session_id = $1 AND engine = 'nativo'
		AND encoder = 'NVENC H.265' AND encoder_gpu = 'RTX 4070' AND source_fps = 60 AND capture_ms = 1.5
		AND convert_ms = 0.5 AND drop_capture = 1 AND drop_encode = 2 AND target_kbps = 18000`, sessionA); n != 1 {
		t.Error("amostra sem os sinais do motor")
	}
	if n := count(t, db, `SELECT count(*) FROM live_samples WHERE session_id = $1 AND engine IS NULL AND encoder IS NULL
		AND encoder_gpu IS NULL AND source_fps IS NULL AND drop_encode IS NULL AND target_kbps IS NULL`, sessionB); n != 1 {
		t.Error("amostra antiga não ficou nula")
	}
}

// Regressão: a live que começava no motor novo e caía para o Chromium contava inteira
// como nativa, porque o motor vinha só do codec_escolhido.
func TestSessionsContaOMotorQueMaisDurouNaLive(t *testing.T) {
	db := newTelemetryDB(t)
	ctx := context.Background()
	repo := NewTelemetryRepository(db)
	sample := func(engine string) *Sample {
		return &Sample{Seconds: 20, EngineSignals: EngineSignals{Engine: engine}}
	}
	live := Report{SessionID: sessionA, Kind: KindShare, Sample: sample(EngineNative),
		Events: []Event{{Type: EventCodecChosen, Detail: "nativo: h265 placa"}}}
	for _, engine := range []string{EngineNative, EngineChromium, EngineChromium} {
		live.Sample = sample(engine)
		if err := repo.Save(ctx, userAna, live); err != nil {
			t.Fatal(err)
		}
		live.Events = nil
	}
	got, err := NewReportRepository(db).Sessions(ctx, time.Now().Add(-time.Hour))
	if err != nil || len(got) != 1 || got[0].Engine != EngineChromium {
		t.Fatalf("motor = %+v, %v", got, err)
	}
}
