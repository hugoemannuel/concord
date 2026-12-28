package music

import (
	"context"
	"errors"
	"strings"
	"testing"
)

const refusedStderr = "ERROR: [youtube] fJ9rUzIMcZQ: Sign in to confirm you’re not a bot. This helps protect our community."

// scriptRun responde pelo que o yt-dlp foi chamado para fazer.
type scriptRun struct {
	calls   []string
	answers map[string]string // trecho dos argumentos → stdout; sem resposta = recusa do YouTube
}

func (s *scriptRun) run(_ context.Context, _ string, args ...string) ([]byte, []byte, error) {
	joined := strings.Join(args, " ")
	s.calls = append(s.calls, joined)
	for part, out := range s.answers {
		if strings.Contains(joined, part) {
			return []byte(out), nil, nil
		}
	}
	return nil, []byte(refusedStderr), errors.New("exit status 1")
}

var queen = Track{VideoID: "fJ9rUzIMcZQ", Title: "Queen – Bohemian Rhapsody (Official Video Remastered)", Artist: "Queen Official", DurationMs: 360_000}

func TestRefusedIsStillUnavailable(t *testing.T) {
	err := mapYTError(refusedStderr, errors.New("exit status 1"))
	if !errors.Is(err, ErrRefused) || !errors.Is(err, ErrUnavailable) {
		t.Fatalf("err = %v", err)
	}
	if errors.Is(mapYTError("ERROR: Video unavailable", errors.New("x")), ErrRefused) {
		t.Fatal("vídeo apagado não é recusa")
	}
}

func TestFetchAudioFallsBackWhenYouTubeRefuses(t *testing.T) {
	s := &scriptRun{answers: map[string]string{
		"scsearch": `{"entries":[
			{"id":"1","title":"Bohemian Rhapsody","uploader":"Queen","duration":30,"url":"https://api.soundcloud.com/tracks/1"},
			{"id":"2","title":"Queen - Bohemian Rhapsody","uploader":"alguem","duration":352.8,"url":"https://api.soundcloud.com/tracks/2"}]}`,
		"https://api.soundcloud.com/tracks/2": "/cache/fJ9rUzIMcZQ.audio.m4a\n",
	}}
	path, err := fetchAudio(context.Background(), NewYTDLP("yt-dlp", "", "", s.run), queen, "/cache")
	if err != nil || path != "/cache/fJ9rUzIMcZQ.audio.m4a" {
		t.Fatalf("path=%q err=%v chamadas=%q", path, err, s.calls)
	}
}

func TestFetchAudioKeepsRefusalWithoutAMatch(t *testing.T) {
	s := &scriptRun{answers: map[string]string{"scsearch": `{"entries":[{"id":"1","title":"Outra coisa","uploader":"x","duration":360,"url":"https://api.soundcloud.com/tracks/1"}]}`}}
	_, err := fetchAudio(context.Background(), NewYTDLP("yt-dlp", "", "", s.run), queen, "/cache")
	if !errors.Is(err, ErrRefused) || len(s.calls) != 2 {
		t.Fatalf("err=%v chamadas=%q", err, s.calls)
	}
}

// Vídeo apagado ou privado falha como sempre: não toca outra coisa no lugar.
func TestFetchAudioOtherFailuresDoNotSearch(t *testing.T) {
	f := &fakeRun{stderr: "ERROR: Video unavailable", err: errors.New("exit status 1")}
	calls := 0
	run := func(ctx context.Context, name string, args ...string) ([]byte, []byte, error) {
		calls++
		return f.run(ctx, name, args...)
	}
	if _, err := fetchAudio(context.Background(), NewYTDLP("yt-dlp", "", "", run), queen, "/cache"); !errors.Is(err, ErrUnavailable) || calls != 1 {
		t.Fatalf("err=%v chamadas=%d", err, calls)
	}
}

func TestResolveRefusedUsesTheSearchData(t *testing.T) {
	s := &scriptRun{answers: map[string]string{"ytsearch": `{"entries":[
		{"id":"outro","title":"Cover","duration":39},
		{"id":"fJ9rUzIMcZQ","title":"Queen – Bohemian Rhapsody","channel":"Queen Official","duration":360}]}`}}
	y := NewYTDLP("yt-dlp", "", "", s.run)
	tr, err := y.Resolve(context.Background(), "https://www.youtube.com/watch?v=fJ9rUzIMcZQ")
	if err != nil || tr.VideoID != "fJ9rUzIMcZQ" || tr.DurationMs != 360_000 {
		t.Fatalf("track=%+v err=%v", tr, err)
	}
	if _, err := y.Resolve(context.Background(), "https://www.youtube.com/watch?v=aaaaaaaaaaa"); !errors.Is(err, ErrRefused) {
		t.Fatalf("sem o vídeo na busca continua a recusa: %v", err)
	}
}

func TestClosestPrefersThePlainTitle(t *testing.T) {
	sec := func(v float64) *float64 { return &v }
	song := Track{Title: "Azul da Cor do Mar", Artist: "Tim Maia", DurationMs: 200_000}
	got := closest(song, []ytInfo{
		{Title: "Tim Maia e Emílio Santiago - Azul da cor do mar", Duration: sec(200), URL: "https://sc/dueto"},
		{Title: "Tim Maia - Azul da Cor do Mar", Duration: sec(203), URL: "https://sc/certa"},
		{Title: "Tim Maia - Azul da Cor do Mar", Duration: nil, URL: "https://sc/sem-duracao"},
	})
	if got != "https://sc/certa" {
		t.Fatalf("escolheu %q", got)
	}
}

func TestSameSong(t *testing.T) {
	cases := []struct {
		name   string
		title  string
		by     string
		length float64
		want   bool
	}{
		{"mesma música noutra conta", "Queen - Bohemian Rhapsody", "alguem", 352, true},
		{"artista só na conta", "Bohemian Rhapsody", "Queen", 355, true},
		{"trecho de 30 s", "Bohemian Rhapsody", "Queen", 30, false},
		{"duração longe", "Queen - Bohemian Rhapsody", "x", 300, false},
		{"versão que ninguém pediu", "Queen - Bohemian Rhapsody (Remix)", "x", 358, false},
		{"outra música do artista", "Queen - Radio Ga Ga", "Queen", 358, false},
		{"mesmo nome, outro artista", "Bohemian Rhapsody", "Banda Cover do Zé", 358, false},
	}
	for _, c := range cases {
		if got := sameSong(queen, c.title, c.by, c.length); got != c.want {
			t.Errorf("%s: %v", c.name, got)
		}
	}
	label := Track{Title: "MATUÊ - QUER VOAR", Artist: "30PRAUM", DurationMs: 200_000}
	if !sameSong(label, "Matuê - Quer Voar", "matue", 201) || alternativeQuery(label) != "matue quer voar" {
		t.Errorf("o canal da gravadora não entra na procura: %q", alternativeQuery(label))
	}
	remix := Track{Title: "Azul da Cor do Mar (Remix)", Artist: "Tim Maia", DurationMs: 220_000}
	if !sameSong(remix, "Tim Maia - Azul Da Cor Do Mar (remix)", "x", 219.7) {
		t.Error("quem pediu o remix recebe o remix")
	}
	if sameSong(Track{Title: "!!!", Artist: "x", DurationMs: 200_000}, "!!!", "x", 200) {
		t.Error("sem palavra para comparar, não arrisca")
	}
	if sameSong(Track{Title: "Azul", DurationMs: 0}, "Azul", "x", 200) {
		t.Error("sem duração, não arrisca")
	}
}
