package liveobs

import (
	"context"
	"testing"
	"time"
)

func share(session string, s Sample) Report {
	return Report{SessionID: session, Kind: KindShare, CallID: callA, Sample: &s}
}

func one(t *testing.T, r *ReportRepository) SessionStats {
	t.Helper()
	got, err := r.Sessions(context.Background(), time.Now().Add(-14*24*time.Hour))
	if err != nil || len(got) != 1 {
		t.Fatalf("sessões = %+v, %v", got, err)
	}
	return got[0]
}

func TestResumoAcompanhaASessaoQueContinua(t *testing.T) {
	db := newTelemetryDB(t)
	ctx := context.Background()
	tel, repo := NewTelemetryRepository(db), NewReportRepository(db)
	save := func(seconds float64) {
		if err := tel.Save(ctx, userAna, share(sessionA, Sample{Seconds: seconds, Codec: "H265"})); err != nil {
			t.Fatal(err)
		}
	}
	save(20)
	if s := one(t, repo); s.Seconds != 20 {
		t.Errorf("primeiro resumo = %v s, quer 20", s.Seconds)
	}
	save(20)
	if s := one(t, repo); s.Seconds != 40 {
		t.Errorf("depois de mais uma amostra = %v s, quer 40", s.Seconds)
	}
	if n := count(t, db, `SELECT count(*) FROM live_session_stats`); n != 1 {
		t.Errorf("linhas = %d, quer 1", n)
	}
}

// A sessão parada há tempo não é relida: é o que deixa o painel rápido.
func TestResumoNaoRefazOQueParou(t *testing.T) {
	db := newTelemetryDB(t)
	ctx := context.Background()
	tel, repo := NewTelemetryRepository(db), NewReportRepository(db)
	old := share(sessionA, Sample{Seconds: 20})
	if err := tel.Save(ctx, userAna, old); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, `UPDATE live_sessions SET last_seen_at = NOW() - interval '2 hours'`); err != nil {
		t.Fatal(err)
	}
	if err := repo.RefreshStats(ctx); err != nil {
		t.Fatal(err)
	}
	if err := tel.Save(ctx, userBia, share(sessionB, Sample{Seconds: 20})); err != nil {
		t.Fatal(err)
	}
	if err := repo.RefreshStats(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, `UPDATE live_session_stats SET seconds = 999 WHERE session_id = $1`, sessionA); err != nil {
		t.Fatal(err)
	}
	if err := repo.RefreshStats(ctx); err != nil {
		t.Fatal(err)
	}
	if n := count(t, db, `SELECT count(*) FROM live_session_stats WHERE seconds = 999`); n != 1 {
		t.Error("a sessão parada foi refeita")
	}
	if n := count(t, db, `SELECT count(*) FROM live_session_stats`); n != 2 {
		t.Errorf("linhas = %d, quer 2", n)
	}
	if err := tel.Prune(ctx, time.Now().Add(-time.Hour)); err != nil {
		t.Fatal(err)
	}
	if n := count(t, db, `SELECT count(*) FROM live_session_stats`); n != 1 {
		t.Errorf("depois da retenção = %d, quer 1", n)
	}
}

// Regressão: tela parada e jogo lento contavam como "abaixo do escolhido" (63% das
// leituras do computador; sem eles, 31%).
func TestAbaixoDoEscolhidoNaoContaTelaParadaNemJogoLento(t *testing.T) {
	native := func(s Sample) Sample {
		s.Engine = EngineNative
		return s
	}
	base := func(fps, source float64, kbps int) Sample {
		s := Sample{Seconds: 20, FPS: fp(fps), CaptureFPS: fp(fps), TargetFPS: intp(60), BitrateKbps: intp(kbps)}
		s.SourceFPS = fp(source)
		return s
	}
	tests := []struct {
		name    string
		target  string
		samples []Sample
		want    *float64
	}{
		{"metade no escolhido, metade perdida", "desktop", []Sample{native(base(60, 60, 8000)), native(base(30, 60, 4000))}, fp(0.5)},
		{"tela parada não entra", "desktop", []Sample{native(base(60, 60, 8000)), native(base(2, 2, 10))}, fp(0)},
		{"jogo a 30 no motor nativo não é defeito", "desktop", []Sample{native(base(60, 60, 8000)), native(base(30, 30, 4000))}, fp(0)},
		{"no Chromium a captura lenta conta", "desktop", []Sample{{Seconds: 20, FPS: fp(30), CaptureFPS: fp(30), TargetFPS: intp(60), BitrateKbps: intp(4000)}}, fp(1)},
		{"a tela do celular só manda quadro quando muda", "android", []Sample{
			{Seconds: 20, FPS: fp(29), CaptureFPS: fp(30), TargetFPS: intp(30), BitrateKbps: intp(3000)},
			{Seconds: 20, FPS: fp(12), CaptureFPS: fp(12), TargetFPS: intp(30), BitrateKbps: intp(2000)},
		}, fp(0)},
		{"ninguém assistindo: sem dado", "desktop", []Sample{{Seconds: 20, FPS: fp(0), TargetFPS: intp(60)}}, nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			db := newTelemetryDB(t)
			for _, s := range tt.samples {
				r := share(sessionA, s)
				r.Context.Target = tt.target
				if err := NewTelemetryRepository(db).Save(context.Background(), userAna, r); err != nil {
					t.Fatal(err)
				}
			}
			got := one(t, NewReportRepository(db)).BelowRatio
			if (got == nil) != (tt.want == nil) || (got != nil && !near(*got, *tt.want)) {
				t.Errorf("abaixo = %v, quer %v", got, tt.want)
			}
		})
	}
}
