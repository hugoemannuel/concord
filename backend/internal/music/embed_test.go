package music

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestSilenceLastsExactlyTheTime(t *testing.T) {
	r := silence(1500 * time.Millisecond)
	b, err := io.ReadAll(r)
	if err != nil {
		t.Fatal(err)
	}
	if want := SampleRate * 3 / 2 * Channels * 4; len(b) != want {
		t.Fatalf("bytes = %d, quero %d", len(b), want)
	}
	for _, v := range b {
		if v != 0 {
			t.Fatal("silêncio com som")
		}
	}
	if err := r.Close(); err != nil {
		t.Fatal(err)
	}
	if b, _ := io.ReadAll(silence(-time.Second)); len(b) != 0 {
		t.Fatalf("tempo negativo devolveu %d bytes", len(b))
	}
}

// embedHarness: o vídeo "x" não baixa de lugar nenhum; opens diz se ele abre no player oficial.
func embedHarness(t *testing.T, opens bool) *harness {
	t.Helper()
	h := newHarness(t, 0.2, time.Minute)
	h.src.fail["x"] = true
	h.p.deps.Embeddable = func(_ context.Context, id string) bool { return opens && id == "x" }
	return h
}

func TestTrackWithoutAudioPlaysInTheOfficialPlayer(t *testing.T) {
	h := embedHarness(t, true)
	before := time.Now()
	if _, err := h.p.Enqueue([]*Item{req("x", "ana")}, "texto"); err != nil {
		t.Fatal(err)
	}
	eventually(t, "faixa tocando", func() bool { return nowID(h.p) != "" })

	s := h.p.Snapshot()
	if !s.Now.Embed || s.Now.AudioPath != "" {
		t.Fatalf("faixa = %+v, quero a do player oficial", s.Now)
	}
	// O começo é marcado para a frente: dá tempo de o player abrir para todo mundo.
	if s.StartedAt.Before(before.Add(embedLead)) {
		t.Fatalf("começa em %v, quero pelo menos %v depois", s.StartedAt.Sub(before), embedLead)
	}
	if got := h.n.allPublics(); len(got) != 0 {
		t.Fatalf("avisou que pulou: %v", got)
	}
	v := BuildState(h.p, time.Now()).Now.Item
	if !v.Embed || v.HasVideo {
		t.Fatalf("estado = %+v, quero embed e sem o vídeo baixado", v)
	}
}

func TestTrackThatDoesNotOpenAnywhereIsSkipped(t *testing.T) {
	h := embedHarness(t, false)
	if _, err := h.p.Enqueue([]*Item{req("x", "ana"), req("b", "ana")}, "texto"); err != nil {
		t.Fatal(err)
	}
	eventually(t, "faixa tocando", func() bool { return nowID(h.p) != "" })
	if now := h.p.Snapshot().Now; now.Track.VideoID != "b" || now.Embed {
		t.Fatalf("tocando = %+v, quero b pelo servidor", now)
	}
	if h.n.lastPublic() == "" {
		t.Fatal("pulou sem avisar")
	}
}

func TestEmbedLastsTheVideoPlusTheOverlap(t *testing.T) {
	h := embedHarness(t, true)
	it := req("x", "ana")
	it.Track.DurationMs, it.ResumeAt = 10_000, 4*time.Second
	h.p.ctx = context.Background()
	audio, r, err := h.p.loadTrack(context.Background(), it)
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(r)
	// O que falta do vídeo, a espera do começo e a passagem para a próxima (que não corta o fim).
	want := 6*time.Second + embedLead + h.p.deps.Crossfade
	if got := time.Duration(len(b)/4/Channels) * time.Second / SampleRate; got != want {
		t.Fatalf("dura %v, quero %v", got, want)
	}
	if !audio.Embed || audio.DurationMs != 10_000 {
		t.Fatalf("audio = %+v", audio)
	}
}

func TestCancelledTrackDoesNotAskYouTube(t *testing.T) {
	h := embedHarness(t, true)
	h.p.deps.Embeddable = func(context.Context, string) bool {
		t.Error("perguntou por faixa que saiu da fila")
		return true
	}
	h.p.ctx = context.Background()
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, _, err := h.p.loadTrack(ctx, req("x", "ana")); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("err = %v", err)
	}
}

func TestYouTubeEmbedCheck(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("url") != "https://www.youtube.com/watch?v=pode" {
			w.WriteHeader(http.StatusUnauthorized)
		}
	}))
	defer srv.Close()
	check := newEmbedCheck(srv.Client(), srv.URL)
	if !check(context.Background(), "pode") {
		t.Error("vídeo liberado foi recusado")
	}
	if check(context.Background(), "bloqueado") {
		t.Error("vídeo bloqueado foi aceito")
	}
	srv.Close()
	if check(context.Background(), "pode") {
		t.Error("sem resposta do YouTube não dá para prometer o player")
	}
}
