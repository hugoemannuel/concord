package music

// Quando o YouTube se recusa a entregar uma faixa a este servidor (pede login), o Maestro
// procura a mesma gravação no SoundCloud. Só toca se nome e duração batem: antes avisar
// que não deu do que tocar outra coisa.

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"math"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode"
)

// ErrRefused: o YouTube não entrega a este servidor. O vídeo existe (é também um ErrUnavailable).
var ErrRefused = errors.New("o YouTube recusou este servidor")

const (
	alternativeCandidates = 8
	alternativeFormat     = "bestaudio/best"
	// A mesma gravação varia pouco: silêncio no fim, vinheta do clipe.
	minLengthSlack = 10.0
	lengthSlack    = 0.05
)

// alternativeSource: a fonte que sabe procurar a faixa noutro lugar.
type alternativeSource interface {
	AlternativeAudio(ctx context.Context, t Track, dir string) (string, error)
}

// fetchAudio baixa a faixa; recusada pelo YouTube, tenta a mesma música na outra fonte.
func fetchAudio(ctx context.Context, src Source, t Track, dir string) (string, error) {
	path, err := src.DownloadAudio(ctx, t.VideoID, dir)
	other, ok := src.(alternativeSource)
	if err == nil || !ok || !errors.Is(err, ErrRefused) {
		return path, err
	}
	path, altErr := other.AlternativeAudio(ctx, t, dir)
	if altErr != nil {
		return "", fmt.Errorf("%w; outra fonte: %v", err, altErr)
	}
	return path, nil
}

func (y *YTDLP) AlternativeAudio(ctx context.Context, t Track, dir string) (string, error) {
	info, err := y.json(ctx, "-J", "--flat-playlist", "scsearch"+strconv.Itoa(alternativeCandidates)+":"+alternativeQuery(t))
	if err != nil {
		return "", err
	}
	url := closest(t, info.Entries)
	if url == "" {
		return "", errors.New("nenhuma gravação igual")
	}
	return y.downloadURL(ctx, alternativeFormat, ".audio", t.VideoID, dir, url)
}

// closest: entre as gravações iguais, a de título com menos palavras a mais ("Artista -
// Música" antes de "Artista e Outro - Música"). "" = nenhuma serve.
func closest(t Track, found []ytInfo) string {
	want, _ := songWords(fullName(t))
	best, fewest := "", math.MaxInt
	for _, e := range found {
		if e.Duration == nil || !strings.HasPrefix(e.URL, "https://") || !sameSong(t, e.Title, e.Uploader, *e.Duration) {
			continue
		}
		title, _ := songWords(e.Title)
		extra := len(slices.DeleteFunc(title, func(w string) bool { return slices.Contains(want, w) }))
		if extra < fewest {
			best, fewest = e.URL, extra
		}
	}
	return best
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

// Palavras que não mudam a música, e as que dizem que é outra gravação.
var (
	fillerWords  = wordSet("official oficial video audio clipe lyrics lyric letra legendado music musica hd hq 4k mv visualizer remastered remaster remasterizado feat ft topic vevo")
	versionWords = wordSet("remix cover live vivo karaoke instrumental acoustic acustico nightcore slowed sped reverb mashup edit bootleg 8d loop")
	plainLetters = strings.NewReplacer(
		"à", "a", "á", "a", "â", "a", "ã", "a", "ä", "a", "ç", "c", "è", "e", "é", "e", "ê", "e", "ë", "e",
		"ì", "i", "í", "i", "î", "i", "ï", "i", "ñ", "n", "ò", "o", "ó", "o", "ô", "o", "õ", "o", "ö", "o",
		"ù", "u", "ú", "u", "û", "u", "ü", "u")
)

func wordSet(words string) map[string]bool {
	set := map[string]bool{}
	for _, w := range strings.Fields(words) {
		set[w] = true
	}
	return set
}

func words(s string) []string {
	return strings.FieldsFunc(plainLetters.Replace(strings.ToLower(s)), func(r rune) bool {
		return !unicode.IsLetter(r) && !unicode.IsNumber(r)
	})
}

// brackets: "(Official Video)", "[4K UPGRADE]". Só a versão, se houver, interessa ali.
var brackets = regexp.MustCompile(`[(\[][^)\]]*[)\]]`)

// songWords separa o que identifica a música (sem repetir) do que diz a versão.
func songWords(s string) (core []string, versions map[string]bool) {
	seen := map[string]bool{}
	versions = map[string]bool{}
	for _, w := range words(s) {
		if versionWords[w] {
			versions[w] = true
		}
	}
	for _, w := range words(brackets.ReplaceAllString(s, " ")) {
		if !fillerWords[w] && !versionWords[w] && !seen[w] {
			core = append(core, w)
		}
		seen[w] = true
	}
	return core, versions
}

// fullName: "artista título". Título "Artista - Música" já traz o artista, e aí o canal
// costuma ser a gravadora.
func fullName(t Track) string {
	if strings.Contains(t.Title, " - ") || strings.Contains(t.Title, " – ") {
		return t.Title
	}
	return t.Artist + " " + t.Title
}

func alternativeQuery(t Track) string {
	core, versions := songWords(fullName(t))
	for w := range versions {
		core = append(core, w)
	}
	return strings.Join(core, " ")
}

// sameSong: todas as palavras do pedido, a mesma versão e quase a mesma duração. Título
// sem nenhuma palavra ("!!!") não dá para conferir: não serve.
func sameSong(t Track, title, uploader string, seconds float64) bool {
	titleWords, wantVersions := songWords(t.Title)
	_, versions := songWords(title)
	if len(titleWords) == 0 || !maps.Equal(versions, wantVersions) || !sameLength(float64(t.DurationMs)/1000, seconds) {
		return false
	}
	want, _ := songWords(fullName(t))
	got := wordSet(strings.Join(words(title+" "+uploader), " "))
	return !slices.ContainsFunc(want, func(w string) bool { return !got[w] })
}

func sameLength(want, got float64) bool {
	return want > 0 && math.Abs(want-got) <= math.Max(minLengthSlack, want*lengthSlack)
}
