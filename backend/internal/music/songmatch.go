package music

// Dois títulos são a mesma música? Cada postagem escreve de um jeito ("Artista - Música (Ao
// Vivo) part. Fulano", "Música | Artista"); aqui saem o artista, o nome e a versão.

import (
	"maps"
	"math"
	"regexp"
	"slices"
	"strings"
	"unicode"
)

type song struct {
	asked    []string // o título inteiro, para saber o que é novidade numa postagem
	artist   []string
	title    []string
	versions map[string]bool // live, remix, fast...
}

const (
	versionLive = "live"
	// A mesma gravação bate quase no segundo; um cover com o mesmo título erra por 5 a 15 s.
	lengthSlack = 3.0
	// Com outros nomes no título (DJ, banda), só no segundo exato.
	busyTitleSlack = 1.5
	busyTitleWords = 2
	// Postada pelo próprio artista e sem nada a mais no título, não é cover.
	ownPostSlack = 10.0
	// Nome escrito junto ("NxZero"): curto demais apareceria dentro de qualquer palavra.
	minJoinedName = 5
)

var (
	// Palavras que não mudam a música.
	fillerWords = wordSet("official oficial video videoclipe audio clipe lyrics lyric letra legendado music musica hd hq 4k mv visualizer remastered remaster remasterizado vevo download baixar free mp3 prod")
	// Ligações: "Henrique e Juliano" = "Henrique & Juliano", "The Weeknd" = "Weeknd".
	linkWords = wordSet("e and y the")
	// O que o canal põe em volta do nome do artista.
	artistFiller = wordSet("cantor cantora banda topic")
	guestWords   = wordSet("feat ft featuring prod part participacao")
	romanNumbers = wordSet("i ii iii iv v vi vii viii ix x one two three")

	// As palavras que dizem que é outra gravação, e a versão de cada uma.
	versionWords = map[string]string{
		"live": versionLive, "vivo": versionLive,
		"remix": "remix", "rmx": "remix", "rework": "remix", "bootleg": "remix", "flip": "remix", "remake": "remix",
		"sped": "fast", "spedup": "fast", "speed": "fast", "speedup": "fast", "nightcore": "fast",
		"slowed": "slow", "slow": "slow", "reverb": "reverb",
		"karaoke": "instrumental", "instrumental": "instrumental", "playback": "instrumental",
		"acapella": "vocals", "vocals": "vocals", "vocais": "vocals",
		"acoustic": "acoustic", "acustico": "acoustic",
		"violao": "acoustic", "piano": "piano", "guitar": "guitar", "drum": "drum", "drums": "drum", "drummer": "drum",
		"along": "instrumental", "choir": "cover", "tribute": "cover", "tributo": "cover", "solo": "solo",
		"boosted": "boosted", "concert": versionLive, "lofi": "lofi", "hardstyle": "remix", "amapiano": "remix",
		"cover": "cover", "parodia": "parody", "parody": "parody", "mashup": "mashup", "medley": "mashup", "x": "mashup",
		"edit": "edit", "extended": "extended", "8d": "8d", "loop": "loop", "demo": "demo", "taylors": "taylors",
	}

	plainLetters = strings.NewReplacer(
		"à", "a", "á", "a", "â", "a", "ã", "a", "ä", "a", "ç", "c", "è", "e", "é", "e", "ê", "e", "ë", "e",
		"ì", "i", "í", "i", "î", "i", "ï", "i", "ñ", "n", "ò", "o", "ó", "o", "ô", "o", "õ", "o", "ö", "o",
		"ù", "u", "ú", "u", "û", "u", "ü", "u", "'", "", "’", "", "$", "s")
	bangLetter = regexp.MustCompile(`(\pL)!(\pL)`) // "FE!N", "P!nk"

	brackets  = regexp.MustCompile(`[(\[][^)\]]*[)\]]`) // "(Official Video)", "[4K UPGRADE]"
	separator = regexp.MustCompile(`\s+[-–—|｜]\s+`)
	quoted    = regexp.MustCompile(`^(.+?)\s['"‘“](.{3,}?)['"’”](?:\s|$)`) // BTS 'Dynamite' Official MV
)

// bracketMark fica no lugar do que estava entre parênteses.
const bracketMark = "\x00"

func wordSet(words string) map[string]bool {
	set := map[string]bool{}
	for _, w := range strings.Fields(words) {
		set[w] = true
	}
	return set
}

func words(s string) []string {
	plain := bangLetter.ReplaceAllString(plainLetters.Replace(strings.ToLower(s)), "${1}i$2")
	return strings.FieldsFunc(plain, func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsNumber(r) })
}

func join(list []string) string { return strings.Join(list, " ") }

// parseSong lê "Artista - Música"; sem separador, o artista é o canal.
func parseSong(t Track) song {
	text := brackets.ReplaceAllString(t.Title, " "+bracketMark+" ")
	artist, title := t.Artist, text
	if parts := separator.Split(text, -1); len(parts) > 1 && len(titleWords(parts[1])) == 0 {
		title = parts[0] // "Música | Clipe Oficial"
	} else if len(parts) > 1 && len(words(parts[0])) > 0 {
		artist, title = parts[0], parts[1]
	} else if m := quoted.FindStringSubmatch(text); m != nil {
		artist, title = m[1], m[2]
	}
	return song{asked: words(t.Title + " " + t.Artist), artist: artistWords(artist), title: titleWords(title), versions: versionsOf(t.Title)}
}

// artistWords: só o primeiro de uma lista, que é quem as outras postagens sempre citam.
func artistWords(s string) []string {
	s = strings.ReplaceAll(s, bracketMark, " ")
	for _, one := range strings.Split(s, ",") {
		if core := without(beforeGuests(words(one)), fillerWords, linkWords, artistFiller); len(core) > 0 {
			return core
		}
	}
	return without(words(s), fillerWords)
}

func titleWords(s string) []string {
	for _, piece := range strings.Split(s, bracketMark) {
		core := beforeLive(beforeGuests(words(piece)))
		if named := without(core, fillerWords, linkWords); len(named) > 0 {
			return named
		}
	}
	return nil
}

// beforeGuests corta em "feat. Fulano"; "Part 2" e "Part II" são do nome da música.
func beforeGuests(list []string) []string {
	for i, w := range list {
		if i == 0 || !guestWords[w] {
			continue
		}
		if w == "part" && (i+1 == len(list) || isNumber(list[i+1])) {
			continue
		}
		return list[:i]
	}
	return list
}

func isNumber(w string) bool { return romanNumbers[w] || unicode.IsNumber([]rune(w)[0]) }

// beforeLive corta em "Ao Vivo em Maceió"; no começo ("Live Forever") é o nome da música.
func beforeLive(list []string) []string {
	i := slices.IndexFunc(list, func(w string) bool { return versionWords[w] == versionLive })
	if i <= 0 {
		return list
	}
	if i > 1 && list[i-1] == "ao" {
		i--
	}
	return list[:i]
}

// without tira as palavras dos conjuntos, as de versão (menos a primeira) e as repetidas.
func without(list []string, sets ...map[string]bool) []string {
	var out []string
	for i, w := range list {
		skip := slices.ContainsFunc(sets, func(set map[string]bool) bool { return set[w] })
		if skip || (i > 0 && versionWords[w] != "") || slices.Contains(out, w) {
			continue
		}
		out = append(out, w)
	}
	return out
}

func versionsOf(s string) map[string]bool {
	set := map[string]bool{}
	for _, w := range words(s) {
		if v := versionWords[w]; v != "" {
			set[v] = true
		} else if strings.Contains(w, "remix") { // "LofiRemix"
			set["remix"] = true
		}
	}
	return set
}

// query é o que se escreve na busca. "Ao vivo" fica de fora: a mesma gravação costuma estar
// lá sem dizer isso.
func (s song) query() string {
	out := slices.Concat(s.artist, s.title)
	for _, v := range slices.Sorted(maps.Keys(s.versions)) {
		if v != versionLive {
			out = append(out, searchWord(v))
		}
	}
	return join(out)
}

func searchWord(version string) string {
	switch version {
	case "fast":
		return "sped up"
	case "slow":
		return "slowed"
	case "taylors":
		return "taylor's version"
	}
	return version
}

// sameName: a postagem cita o artista e a música.
func (s song) sameName(title, uploader string) bool {
	if len(s.title) == 0 || len(s.artist) == 0 {
		return false
	}
	found := words(title + " " + uploader)
	joined := strings.Join(found, "")
	has := func(name []string) bool {
		if !slices.ContainsFunc(name, func(w string) bool { return !slices.Contains(found, w) }) {
			return true
		}
		together := strings.Join(name, "")
		return len(together) >= minJoinedName && strings.Contains(joined, together)
	}
	return has(s.artist) && has(s.title)
}

// sameVersion compara tudo menos o "ao vivo", que volta à parte.
func (s song) sameVersion(title string) (same, sameLive bool) {
	got := versionsOf(title)
	sameLive = got[versionLive] == s.versions[versionLive]
	got[versionLive] = s.versions[versionLive]
	want := maps.Clone(s.versions)
	want[versionLive] = s.versions[versionLive]
	return maps.Equal(got, want), sameLive
}

// extraWords: quanto o título tem além do pedido ("Artista e Outro - Música").
func (s song) extraWords(title string) int {
	extra := without(words(title), fillerWords, linkWords, guestWords, wordSet("ao"))
	return len(slices.DeleteFunc(extra, func(w string) bool {
		return versionWords[w] != "" || slices.Contains(s.asked, w)
	}))
}

// slackFor: quanto a duração pode variar, conforme quem postou e o que mais diz o título.
func (s song) slackFor(uploader string, extras int) float64 {
	switch {
	case extras >= busyTitleWords:
		return busyTitleSlack
	case extras == 0 && slices.Equal(artistWords(uploader), s.artist):
		return ownPostSlack
	}
	return lengthSlack
}

func sameLength(want, got float64) bool { return within(want, got, lengthSlack) }

func within(want, got, slack float64) bool { return want > 0 && math.Abs(want-got) <= slack }

// agreedLength: a duração em que mais postagens da mesma música concordam (0 = nenhuma dupla).
func agreedLength(s song, found []Track) float64 {
	var all []float64
	for _, t := range found {
		same, sameLive := s.sameVersion(t.Title)
		if same && (sameLive || s.versions[versionLive]) && s.sameName(t.Title, t.Artist) {
			all = append(all, float64(t.DurationMs)/1000)
		}
	}
	best, most := 0.0, 1 // ela mesma não conta como concordância
	for _, d := range all {
		near := 0
		for _, other := range all {
			if sameLength(other, d) {
				near++
			}
		}
		if near > most {
			best, most = d, near
		}
	}
	return best
}
