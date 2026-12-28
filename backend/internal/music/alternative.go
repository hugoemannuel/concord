package music

// Quando o YouTube se recusa a entregar uma faixa a este servidor (pede login), o Maestro
// procura a mesma música no SoundCloud. Só toca se artista, nome, versão e duração batem:
// antes avisar que não deu do que tocar outra coisa. ADR 0153.

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"log"
	"math"
	"slices"
	"strconv"
	"strings"
)

// ErrRefused: o YouTube não entrega a este servidor. O vídeo existe (é também um ErrUnavailable).
var ErrRefused = errors.New("o YouTube recusou este servidor")

const (
	// As oficiais são trechos de 30 s e ocupam o topo da busca: é preciso olhar mais fundo.
	alternativeCandidates = 30
	// Parte das gravações é protegida (DRM) e só se descobre ao baixar.
	alternativeTries  = 4
	alternativeFormat = "bestaudio/best"
	lengthCandidates  = 10
)

// Audio é o arquivo baixado e quanto a gravação dura (pode não ser o tempo do clipe pedido).
type Audio struct {
	Path       string
	DurationMs int64
	Title      string // o da postagem usada
	Embed      bool   // sem som aqui: toca no player oficial (embed.go)
}

// alternativeSource: a fonte que sabe procurar a faixa noutro lugar.
type alternativeSource interface {
	AlternativeAudio(ctx context.Context, t Track, dir string) (Audio, error)
}

// fetchAudio baixa a faixa; recusada pelo YouTube, tenta a mesma música na outra fonte.
func fetchAudio(ctx context.Context, src Source, t Track, dir string) (Audio, error) {
	path, err := src.DownloadAudio(ctx, t.VideoID, dir)
	other, ok := src.(alternativeSource)
	if err == nil || !ok || !errors.Is(err, ErrRefused) {
		return Audio{Path: path, DurationMs: t.DurationMs, Title: t.Title}, err
	}
	audio, altErr := other.AlternativeAudio(ctx, t, dir)
	if altErr != nil {
		return Audio{}, fmt.Errorf("%w; outra fonte: %v", err, altErr)
	}
	log.Printf("[music] %s veio da outra fonte", t.VideoID)
	return audio, nil
}

func (y *YTDLP) AlternativeAudio(ctx context.Context, t Track, dir string) (Audio, error) {
	s := parseSong(t)
	// O vídeo pedido pode ser um clipe com abertura: vale também a duração da música em si.
	posts := make(chan []Track, 1)
	go func() { posts <- y.otherPosts(ctx, s) }()
	info, err := y.json(ctx, "-J", "--flat-playlist", "scsearch"+strconv.Itoa(alternativeCandidates)+":"+s.query())
	studio := agreedLength(s, <-posts)
	if err != nil {
		return Audio{}, err
	}
	return y.firstThatDownloads(ctx, t, dir, ranked(t, info.Entries, studio))
}

// otherPosts: a busca do YouTube responde mesmo quando ele não entrega o vídeo.
func (y *YTDLP) otherPosts(ctx context.Context, s song) []Track {
	found, err := y.Search(ctx, s.query()+" audio", lengthCandidates)
	if err != nil {
		return nil
	}
	return found
}

func (y *YTDLP) firstThatDownloads(ctx context.Context, t Track, dir string, found []ytInfo) (Audio, error) {
	err := errors.New("nenhuma gravação igual")
	for _, e := range found[:min(len(found), alternativeTries)] {
		var path string
		if path, err = y.downloadURL(ctx, alternativeFormat, ".audio", t.VideoID, dir, e.URL); err == nil {
			return Audio{Path: path, DurationMs: int64(math.Round(*e.Duration * 1000)), Title: e.Title}, nil
		}
		if ctx.Err() != nil {
			break
		}
	}
	return Audio{}, err
}

// ranked: as gravações que servem, da melhor para a pior. Antes as iguais à pedida; depois,
// com studio (a duração da música em si), as de estúdio. Entre elas, a de título mais limpo.
func ranked(t Track, found []ytInfo, studio float64) []ytInfo {
	type option struct {
		info         ytInfo
		tier, extras int
	}
	s := parseSong(t)
	var options []option
	for _, e := range found {
		if e.Duration == nil || !strings.HasPrefix(e.URL, "https://") || !s.sameName(e.Title, e.Uploader) {
			continue
		}
		extras := s.extraWords(e.Title)
		if tier, ok := s.tier(e.Title, s.slackFor(e.Uploader, extras), *e.Duration, float64(t.DurationMs)/1000, studio); ok {
			options = append(options, option{e, tier, extras})
		}
	}
	slices.SortStableFunc(options, func(a, b option) int {
		return cmp.Or(cmp.Compare(a.tier, b.tier), cmp.Compare(a.extras, b.extras))
	})
	out := make([]ytInfo, len(options))
	for i, o := range options {
		out[i] = o.info
	}
	return out
}

// tier: 0 = a gravação pedida; 1 = a mesma música, pela duração de estúdio.
func (s song) tier(title string, slack, seconds, asked, studio float64) (int, bool) {
	same, _ := s.sameVersion(title)
	if same && within(asked, seconds, slack) {
		return 0, true // mesmo sem dizer que é ao vivo: é a mesma gravação
	}
	// "Live Forever" diz live e é de estúdio.
	live := versionsOf(title)[versionLive] && !versionsOf(join(s.title))[versionLive]
	busy := slack == busyTitleSlack // duas provas fracas juntas: costuma ser cover
	return 1, same && !live && !busy && within(studio, seconds, slack)
}

// resolveBySearch: o que a busca do YouTube diz do vídeo (ela responde quando a página não).
func (y *YTDLP) resolveBySearch(ctx context.Context, url string) (Track, bool) {
	tracks, err := y.Search(ctx, videoIDOf(url), 3)
	if err != nil {
		return Track{}, false
	}
	for _, t := range tracks {
		if url == videoURL(t.VideoID) {
			return t, true
		}
	}
	return Track{}, false
}

func videoIDOf(url string) string { return strings.TrimPrefix(url, videoURL("")) }
