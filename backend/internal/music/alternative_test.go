package music

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"
)

const refusedStderr = "ERROR: [youtube] fJ9rUzIMcZQ: Sign in to confirm you’re not a bot. This helps protect our community."

// scriptRun responde pelo que o yt-dlp foi chamado para fazer.
type scriptRun struct {
	mu      sync.Mutex // as duas buscas correm juntas
	calls   []string
	answers map[string]string // trecho dos argumentos → stdout; sem resposta = recusa do YouTube
}

func (s *scriptRun) run(_ context.Context, _ string, args ...string) ([]byte, []byte, error) {
	joined := strings.Join(args, " ")
	s.mu.Lock()
	s.calls = append(s.calls, joined)
	s.mu.Unlock()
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
			{"id":"2","title":"Queen - Bohemian Rhapsody","uploader":"alguem","duration":358.8,"url":"https://api.soundcloud.com/tracks/2"}]}`,
		"https://api.soundcloud.com/tracks/2": "/cache/fJ9rUzIMcZQ.audio.m4a\n",
	}}
	got, err := fetchAudio(context.Background(), NewYTDLP("yt-dlp", "", "", s.run), queen, "/cache")
	if err != nil || got.Path != "/cache/fJ9rUzIMcZQ.audio.m4a" || got.DurationMs != 358_800 {
		t.Fatalf("audio=%+v err=%v chamadas=%q", got, err, s.calls)
	}
}

func TestFetchAudioKeepsRefusalWithoutAMatch(t *testing.T) {
	s := &scriptRun{answers: map[string]string{"scsearch": `{"entries":[{"id":"1","title":"Outra coisa","uploader":"x","duration":360,"url":"https://api.soundcloud.com/tracks/1"}]}`}}
	_, err := fetchAudio(context.Background(), NewYTDLP("yt-dlp", "", "", s.run), queen, "/cache")
	// YouTube, segunda fonte e a duração real: nada serviu.
	if !errors.Is(err, ErrRefused) || len(s.calls) != 3 {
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

func sec(v float64) *float64 { return &v }

func TestRankedPrefersThePlainTitle(t *testing.T) {
	azul := Track{Title: "Azul da Cor do Mar", Artist: "Tim Maia", DurationMs: 200_000}
	got := ranked(azul, []ytInfo{
		{Title: "Tim Maia e Emílio Santiago - Azul da cor do mar", Duration: sec(200), URL: "https://sc/dueto"},
		{Title: "Tim Maia - Azul da Cor do Mar", Duration: sec(203), URL: "https://sc/certa"},
		{Title: "Tim Maia - Azul da Cor do Mar", Duration: nil, URL: "https://sc/sem-duracao"},
		{Title: "Tim Maia - Azul da Cor do Mar", Duration: sec(200), URL: "file:///etc/passwd"},
	}, 0)
	if len(got) != 2 || got[0].URL != "https://sc/certa" || got[1].URL != "https://sc/dueto" {
		t.Fatalf("ordem = %+v", got)
	}
}

const twoOfTheSame = `{"entries":[
	{"id":"1","title":"Queen - Bohemian Rhapsody","uploader":"a","duration":360,"url":"https://api.soundcloud.com/tracks/1"},
	{"id":"2","title":"Queen - Bohemian Rhapsody","uploader":"b","duration":358,"url":"https://api.soundcloud.com/tracks/2"}]}`

// A primeira gravação pode ser protegida (DRM): a seguinte serve igual.
func TestFetchAudioTriesTheNextRecording(t *testing.T) {
	s := &scriptRun{answers: map[string]string{"scsearch": twoOfTheSame, "https://api.soundcloud.com/tracks/2": "/cache/x.audio.mp3\n"}}
	got, err := fetchAudio(context.Background(), NewYTDLP("yt-dlp", "", "", s.run), queen, "/cache")
	if err != nil || got.Path != "/cache/x.audio.mp3" || got.DurationMs != 358_000 {
		t.Fatalf("audio=%+v err=%v chamadas=%q", got, err, s.calls)
	}
}

// O clipe tem abertura e fim que a música não tem: vale a duração em que outras postagens
// da mesma música concordam.
func TestFetchAudioUsesTheRealLengthOfTheSong(t *testing.T) {
	clip := Track{VideoID: "4NRXx6U8ABQ", Title: "The Weeknd - Blinding Lights (Official Video)", Artist: "The Weeknd", DurationMs: 263_000}
	s := &scriptRun{answers: map[string]string{
		"scsearch": `{"entries":[
			{"id":"1","title":"Blinding Lights","uploader":"The Weeknd","duration":30,"url":"https://api.soundcloud.com/tracks/1"},
			{"id":"2","title":"The Weeknd - Blinding Lights","uploader":"a","duration":201,"url":"https://api.soundcloud.com/tracks/2"}]}`,
		"ytsearch": `{"entries":[
			{"id":"a","title":"The Weeknd - Blinding Lights (Lyrics)","channel":"7clouds","duration":200},
			{"id":"b","title":"Blinding Lights - The Weeknd (Audio)","channel":"x","duration":202},
			{"id":"c","title":"The Weeknd - Blinding Lights (slowed)","channel":"y","duration":240}]}`,
		"https://api.soundcloud.com/tracks/2": "/cache/x.audio.mp3\n",
	}}
	got, err := fetchAudio(context.Background(), NewYTDLP("yt-dlp", "", "", s.run), clip, "/cache")
	if err != nil || got.DurationMs != 201_000 {
		t.Fatalf("audio=%+v err=%v chamadas=%q", got, err, s.calls)
	}
}

func TestFetchAudioStopsWhenCancelled(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	s := &scriptRun{answers: map[string]string{"scsearch": twoOfTheSame}}
	run := func(c context.Context, name string, args ...string) ([]byte, []byte, error) {
		out, stderr, err := s.run(c, name, args...)
		if strings.Contains(strings.Join(args, " "), "tracks/1") {
			cancel()
		}
		return out, stderr, err
	}
	if _, err := fetchAudio(ctx, NewYTDLP("yt-dlp", "", "", run), queen, "/cache"); err == nil || len(s.calls) != 4 {
		t.Fatalf("err=%v chamadas=%q", err, s.calls)
	}
}

func TestAgreedLength(t *testing.T) {
	song := parseSong(Track{Title: "50 Cent - In Da Club (Official Music Video)", Artist: "50 Cent"})
	found := []Track{
		{Title: "In Da Club", Artist: "50 Cent", DurationMs: 194_000},
		{Title: "50 Cent - In Da Club (HQ)", Artist: "Wu Sound", DurationMs: 197_000},
		{Title: "50 Cent - In Da Club (Dirty)", Artist: "x", DurationMs: 221_000},
		{Title: "50 Cent - In Da Club (Slowed)", Artist: "x", DurationMs: 230_000},
		{Title: "50 Cent - In Da Club (sped up)", Artist: "x", DurationMs: 231_000},
		{Title: "50 Cent - Candy Shop", Artist: "50 Cent", DurationMs: 222_000},
	}
	if got := agreedLength(song, found); got != 194 {
		t.Fatalf("duração = %v", got)
	}
	if got := agreedLength(song, found[:1]); got != 0 {
		t.Fatalf("uma postagem só não prova: %v", got)
	}
}
