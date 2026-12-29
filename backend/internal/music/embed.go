package music

// Música que o servidor não consegue baixar toca pelo player oficial do YouTube no app de cada
// pessoa. Para a fila nada muda: o Maestro toca silêncio pelo tempo dela, e o estado diz a todos
// quando ela começa. Ver docs/adr/0156-maestro-player-oficial.md.

import (
	"context"
	"io"
	"log"
	"net/http"
	"net/url"
	"time"
)

const (
	// embedLead: tempo para o player abrir em cada app antes de a música começar para todos.
	embedLead         = 3 * time.Second
	embedCheckTimeout = 5 * time.Second
	oembedURL         = "https://www.youtube.com/oembed"
)

// loadTrack: o som da faixa, ou o silêncio que marca o tempo dela no player oficial.
func (p *Player) loadTrack(ctx context.Context, it *Item) (Audio, io.ReadCloser, error) {
	audio, err := fetchAudio(ctx, p.deps.Source, it.Track, p.deps.CacheDir)
	if err == nil {
		r, err := p.deps.Prepare(p.ctx, audio.Path, it.ResumeAt)
		return audio, r, err
	}
	// Cancelada: saiu da fila enquanto baixava, não falhou.
	if ctx.Err() == context.Canceled || !p.opensInPlayer(it.Track.VideoID) {
		return Audio{}, nil, err
	}
	log.Printf("[music] %s toca pelo player do YouTube", it.Track.VideoID)
	length := time.Duration(it.Track.DurationMs) * time.Millisecond
	// A passagem entra na conta: o fim da música não pode ser cortado pela próxima.
	return Audio{DurationMs: it.Track.DurationMs, Title: it.Track.Title, Embed: true},
		silence(embedLead + length - it.ResumeAt + p.deps.Crossfade), nil
}

func (p *Player) opensInPlayer(videoID string) bool {
	if p.deps.Embeddable == nil {
		return false
	}
	ctx, cancel := context.WithTimeout(p.ctx, embedCheckTimeout)
	defer cancel()
	return p.deps.Embeddable(ctx, videoID)
}

// startDelay: quanto falta para a faixa começar de fato quando chega a vez dela.
func (it *Item) startDelay() time.Duration {
	if it.Embed {
		return embedLead
	}
	return 0
}

// newEmbedCheck pergunta ao YouTube (oEmbed) se o dono do vídeo deixa abrir fora do site.
func newEmbedCheck(client *http.Client, base string) func(ctx context.Context, videoID string) bool {
	return func(ctx context.Context, videoID string) bool {
		q := url.Values{"format": {"json"}, "url": {"https://www.youtube.com/watch?v=" + videoID}}
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, base+"?"+q.Encode(), nil)
		if err != nil {
			return false
		}
		res, err := client.Do(req)
		if err != nil {
			return false
		}
		defer res.Body.Close()
		return res.StatusCode == http.StatusOK
	}
}

type silenceReader struct{ left int64 }

// silence: PCM mudo com essa duração, no formato do mixer.
func silence(d time.Duration) io.ReadCloser {
	samples := int64(max(d, 0)) * SampleRate / int64(time.Second)
	return &silenceReader{left: samples * Channels * 4}
}

func (s *silenceReader) Read(b []byte) (int, error) {
	if s.left == 0 {
		return 0, io.EOF
	}
	n := int(min(int64(len(b)), s.left))
	clear(b[:n])
	s.left -= int64(n)
	return n, nil
}

func (s *silenceReader) Close() error { return nil }
