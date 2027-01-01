package liveobs

import (
	"context"
	"testing"
	"time"
)

func use(live, user, engine string) EngineUse {
	return EngineUse{LiveID: live, UserID: user, Version: "0.8.0", GPU: "RTX", Engine: engine, Seconds: 100}
}

func rowOf(rows []EngineRow, engine, key string) *EngineRow {
	for i := range rows {
		if rows[i].Engine == engine && rows[i].Key == key {
			return &rows[i]
		}
	}
	return nil
}

func TestEngineRowsContaCadaLiveNoMotorQueElaTentou(t *testing.T) {
	stayed := use("1", "ana", EngineNative)
	fellOnAir := use("2", "bia", EngineNative)
	fellOnAir.Fell = "no ar · encoder_failed · 40 s"
	after := use("2", "bia", EngineChromium)
	after.Fell = fellOnAir.Fell
	atStart := use("3", "caio", EngineChromium)
	atStart.Fell = "ao iniciar · publish_failed · 3 s"
	old := use("4", "ana", EngineChromium)
	old.Version = "0.7.10"

	report := engineReport([]EngineUse{stayed, fellOnAir, after, atStart, old})
	native, chromium := rowOf(report.Engines, EngineNative, ""), rowOf(report.Engines, EngineChromium, "")
	if native == nil || native.Lives != 3 || native.People != 3 || native.Falls != 2 {
		t.Errorf("nativo = %+v, quer 3 lives de 3 pessoas, 2 caíram", native)
	}
	if chromium == nil || chromium.Lives != 3 || chromium.People != 3 || chromium.Falls != 0 {
		t.Errorf("chromium = %+v, quer 3 lives (2 que caíram nele e a antiga)", chromium)
	}
	if got := rowOf(report.Versions, EngineNative, "0.8.0"); got == nil || got.Lives != 3 {
		t.Errorf("nativo na 0.8.0 = %+v", got)
	}
	if rowOf(report.Versions, EngineNative, "0.7.10") != nil || rowOf(report.Versions, EngineChromium, "0.7.10") == nil {
		t.Errorf("versões = %+v", report.Versions)
	}
	if got := rowOf(report.GPUs, EngineNative, "RTX"); got == nil || got.Falls != 2 {
		t.Errorf("placa = %+v", got)
	}
}

func TestEngineRowResumeAsLives(t *testing.T) {
	a := use("1", "ana", EngineNative)
	a.Encoder, a.EncoderGPU = "NVENC H.265", "RTX 4070"
	a.MovingSeconds, a.RatioSeconds = 80, 80
	a.StartMs, a.CodecMs, a.ConvertMs, a.SentRatio = fp(1000), fp(4), fp(1), fp(0.9)
	a.Frames, a.DropCapture, a.DropEncode = 6000, 60, 0
	a.Gaps = gaps{80, 20}
	b := use("2", "bia", EngineNative)
	b.Encoder, b.EncoderGPU = a.Encoder, a.EncoderGPU
	b.Seconds = 300
	b.MovingSeconds, b.RatioSeconds = 240, 120
	b.StartMs, b.CodecMs = fp(3000), fp(8)
	b.Frames, b.DropEncode = 6000, 540
	b.Gaps = gaps{120, 60, 0, 0, 120}

	report := engineReport([]EngineUse{a, b})
	row := rowOf(report.Encoders, EngineNative, "NVENC H.265 · RTX 4070")
	if row == nil {
		t.Fatalf("encoders = %+v", report.Encoders)
	}
	checks := []struct {
		name string
		got  *float64
		want float64
	}{
		{"fps entregue ÷ escolhido pesa o tempo", row.FPSRatio, 200.0 / 320},
		{"início é a mediana", row.StartMs, 2000},
		{"encoder pesa o tempo", row.CodecMs, 7},
		{"conversão só de quem tem", row.ConvertMs, 1},
		{"perda na captura", row.DropCaptureRatio, 0.005},
		{"perda no encoder", row.DropEncodeRatio, 0.045},
		{"banda", row.SentRatio, 0.9},
	}
	for _, c := range checks {
		if c.got == nil || !near(*c.got, c.want) {
			t.Errorf("%s = %v, quer %v", c.name, c.got, c.want)
		}
	}
	if !near(row.Gaps["ok"], 0.5) || !near(row.Gaps["parada"], 0.2) || !near(row.Gaps["encoder"], 0.3) {
		t.Errorf("motivos = %v", row.Gaps)
	}
	if rowOf(report.Engines, EngineNative, "").CaptureMs != nil {
		t.Error("espera da captura sem dado devia ser nula")
	}
}

// O que a amostra diz de cada segundo da live, do banco ao motivo.
func TestEngineUsesSeparaOsMotivos(t *testing.T) {
	db := newTelemetryDB(t)
	ctx := context.Background()
	sample := func(fps float64, more func(*Sample)) *Sample {
		s := &Sample{Seconds: 10, FPS: &fps, TargetFPS: intp(60), BitrateKbps: intp(8000),
			EngineSignals: EngineSignals{Engine: EngineNative, SourceFPS: fp(60), TargetKbps: intp(10_000), DropCapture: intp(0), DropEncode: intp(0)}}
		if more != nil {
			more(s)
		}
		return s
	}
	samples := []*Sample{
		sample(59, nil), // ok
		sample(10, func(s *Sample) { s.SourceFPS = fp(0) }),                            // parada
		sample(40, func(s *Sample) { s.SourceFPS, s.BitrateKbps = fp(40), intp(300) }), // parada: quadros sem nada novo
		sample(40, func(s *Sample) { s.SourceFPS = fp(40) }),                           // fonte: jogo a 40
		sample(40, func(s *Sample) { s.DropCapture = intp(200) }),                      // captura
		sample(40, func(s *Sample) { s.DropEncode = intp(200) }),                       // encoder
		sample(40, func(s *Sample) { s.Limitation = "cpu" }),                           // encoder
		sample(30, func(s *Sample) { s.Step = intp(2) }),                               // rede: o controle baixou
		sample(59, func(s *Sample) { s.Step = intp(1) }),                               // rede: menor resolução
		sample(40, nil), // outro
		sample(30, func(s *Sample) { // ok: só a camada de 720p30 tem quem assista
			s.Layers, s.TargetHeight, s.Width, s.Height = intp(1), intp(1080), intp(1280), intp(720)
		}),
		sample(0, func(s *Sample) { s.BitrateKbps = intp(0) }), // ninguém assistindo: não conta
		sample(12, func(s *Sample) { s.Seconds = 0 }),          // a primeira é só a base
	}
	live := Report{SessionID: sessionA, Kind: KindShare, Context: ClientContext{OS: "Windows", Target: "desktop", AppVersion: "0.8.0", GPU: "RTX"},
		Events: []Event{{Type: EventCodecChosen, Detail: "nativo: h265 placa"}}}
	repo := NewTelemetryRepository(db)
	for _, s := range samples {
		live.Sample = s
		if err := repo.Save(ctx, userAna, live); err != nil {
			t.Fatal(err)
		}
		live.Events = nil
	}
	// Fora da comparação: o navegador e o Linux (que tem outro motor).
	for id, c := range map[string]ClientContext{sessionB: {OS: "Windows", Target: "web"}, sessionC: {OS: "Linux", Target: "desktop"}} {
		if err := repo.Save(ctx, userAna, Report{SessionID: id, Kind: KindShare, Context: c, Sample: sample(60, nil)}); err != nil {
			t.Fatal(err)
		}
	}
	uses, err := NewReportRepository(db).EngineUses(ctx, time.Now().Add(-time.Hour))
	if err != nil || len(uses) != 1 {
		t.Fatalf("lives = %+v, %v", uses, err)
	}
	u := uses[0]
	if want := (gaps{20, 20, 10, 10, 20, 20, 10}); u.Gaps != want {
		t.Errorf("segundos por motivo %v = %v, quer %v", gapReasons, u.Gaps, want)
	}
	if u.Engine != EngineNative || u.Version != "0.8.0" || !near(u.MovingSeconds, 80) || u.SentRatio == nil || !near(*u.SentRatio, 0.8) {
		t.Errorf("live = %+v", u)
	}
}

// Versões de antes não mandam o motor na amostra: vale o codec_escolhido.
func TestEngineUsesDasVersoesAntigas(t *testing.T) {
	db := newTelemetryDB(t)
	ctx := context.Background()
	repo := NewTelemetryRepository(db)
	win := ClientContext{OS: "Windows", Target: "desktop"}
	reports := []Report{
		{SessionID: sessionA, Kind: KindShare, Context: win, Sample: &Sample{Seconds: 20}, Events: []Event{{Type: EventCodecChosen, Detail: "nativo: h265 placa"}}},
		{SessionID: sessionB, Kind: KindShare, Context: win, Sample: &Sample{Seconds: 20}, Events: []Event{{Type: EventCodecChosen, Detail: "auto: h264 + vp8"}}},
		{SessionID: sessionC, Kind: KindShare, Context: win, Sample: &Sample{Seconds: 20, EngineSignals: EngineSignals{Engine: EngineChromium}},
			Events: []Event{{Type: EventEngineFell, Detail: "ao iniciar · publish_failed · 3 s"}, {Type: EventEngineSkipped, Detail: "vp8"}}},
	}
	if err := repo.SaveAll(ctx, userAna, reports); err != nil {
		t.Fatal(err)
	}
	r := NewReportRepository(db)
	uses, err := r.EngineUses(ctx, time.Now().Add(-time.Hour))
	if err != nil {
		t.Fatal(err)
	}
	engines := map[string]string{}
	for _, u := range uses {
		engines[u.LiveID] = u.Engine + "|" + u.Fell
	}
	if engines[sessionA] != "nativo|" || engines[sessionB] != "chromium|" || engines[sessionC] != "chromium|ao iniciar · publish_failed · 3 s" {
		t.Errorf("motores = %v", engines)
	}
	notes, err := r.EngineNotes(ctx, time.Now().Add(-time.Hour))
	if err != nil || len(notes) != 2 {
		t.Fatalf("motivos = %+v, %v", notes, err)
	}
	for _, n := range notes {
		if n.Lives != 1 || n.People != 1 || (n.Type == EventEngineFell && (n.What != "ao iniciar" || n.Reason != "publish_failed")) {
			t.Errorf("motivo = %+v", n)
		}
	}
}

// O WebGL põe o driver no nome: a mesma placa com dois drivers é uma linha só.
func TestGPUNameTiraODriverDoNomeDaPlaca(t *testing.T) {
	names := map[string]string{
		"ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 (0x00002484) Direct3D11 vs_5_0 ps_5_0, D3D11)":             "NVIDIA GeForce RTX 3070",
		"ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0, D3D11-31.0.14051.5006)":                  "AMD Radeon RX 6600",
		"ANGLE (Intel, Intel(R) UHD Graphics 630 (0x00003E92) Direct3D11 vs_5_0 ps_5_0, D3D11-27.20.0.13)": "Intel(R) UHD Graphics 630",
		"RTX":           "RTX",
		"ANGLE (NVIDIA": "ANGLE (NVIDIA",
		"":              "",
	}
	for raw, want := range names {
		if got := gpuName(raw); got != want {
			t.Errorf("%q = %q, quer %q", raw, got, want)
		}
	}
}
