package gamesuggestion

import (
	"regexp"
	"slices"
	"strings"
	"time"
)

// Agrupamento das sugestões para a lista do time: cada jogo uma vez, com
// quantas pessoas pediram. Uma sugestão com vários jogos ("Roblox, Minecraft
// e free fire") conta em cada um; grafias do mesmo jogo ("Mine craft",
// "Robolx", "Ff") se juntam.

const (
	// maxSuggesters: pessoas listadas em cada jogo (o total vem em People).
	maxSuggesters = 50
	// maxSpellings: outras grafias mostradas em cada jogo.
	maxSpellings = 5
	// minTypoLen: nomes mais curtos que isso não são juntados por erro de
	// digitação ("dota" e "data" são outra coisa).
	minTypoLen = 5
)

// Person é quem pediu o jogo.
type Person struct {
	UserID      string `json:"user_id"`
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
}

// GameGroup é um jogo na lista do time.
type GameGroup struct {
	// Game: a grafia mais usada.
	Game string `json:"game"`
	// People: pessoas diferentes que pediram; Requests: pedidos (a mesma
	// pessoa pode ter pedido mais de uma vez).
	People   int       `json:"people"`
	Requests int       `json:"requests"`
	LastAt   time.Time `json:"last_at"`
	// Spellings: as outras grafias, da mais usada para a menos.
	Spellings []string `json:"spellings"`
	// Suggesters: quem pediu, do pedido mais recente ao mais antigo (até maxSuggesters).
	Suggesters []Person `json:"suggesters"`
}

// separators: o que separa jogos numa sugestão (vírgula, barra, "e", "ou"...).
var separators = regexp.MustCompile(`(?i)\s*[,;/|+&\n]\s*|\s+(?:e|é|ou|and|or)\s+`)

// splitGames separa os jogos de uma sugestão.
func splitGames(raw string) []string {
	var out []string
	for _, part := range separators.Split(raw, -1) {
		if part = strings.Join(strings.Fields(part), " "); part != "" {
			out = append(out, part)
		}
	}
	return out
}

var accents = strings.NewReplacer(
	"á", "a", "à", "a", "â", "a", "ã", "a", "ä", "a",
	"é", "e", "è", "e", "ê", "e", "ë", "e",
	"í", "i", "ì", "i", "î", "i", "ï", "i",
	"ó", "o", "ò", "o", "ô", "o", "õ", "o", "ö", "o",
	"ú", "u", "ù", "u", "û", "u", "ü", "u", "ç", "c", "ñ", "n",
)

// aliases: nomes do mesmo jogo, já sem espaço nem acento.
var aliases = map[string]string{
	"ff": "freefire", "freefiremax": "freefire",
	"mine": "minecraft", "mc": "minecraft", "minecraftbedrock": "minecraft", "minecraftjava": "minecraft",
	"minecraftpe": "minecraft", "mcpe": "minecraft",
	"cs": "cs2", "csgo": "cs2", "counterstrike": "cs2", "counterstrike2": "cs2", "counterstrikego": "cs2",
	"gta": "gtav", "gta5": "gtav",
	"lol": "leagueoflegends", "valo": "valorant",
}

// gameKey: o nome sem maiúscula, acento, espaço nem pontuação, com os apelidos
// trocados pelo nome do jogo. Vazio se não sobrar nada.
func gameKey(name string) string {
	var b strings.Builder
	for _, r := range accents.Replace(strings.ToLower(name)) {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			b.WriteRune(r)
		}
	}
	key := b.String()
	if alias, ok := aliases[key]; ok {
		return alias
	}
	return key
}

// sameGameTypo: a e b são o mesmo jogo com um erro de digitação (uma letra a
// mais, a menos, trocada ou duas vizinhas invertidas). Nomes curtos e
// números diferentes ("halo3" e "halo4") nunca se juntam.
func sameGameTypo(a, b string) bool {
	if a == b {
		return true
	}
	if len(a) < minTypoLen || len(b) < minTypoLen || digits(a) != digits(b) {
		return false
	}
	return editDistance(a, b) <= 1
}

func digits(s string) string {
	return strings.Map(func(r rune) rune {
		if r >= '0' && r <= '9' {
			return r
		}
		return -1
	}, s)
}

// editDistance: Damerau-Levenshtein restrita (troca de vizinhas conta 1).
func editDistance(a, b string) int {
	prev2, prev, cur := make([]int, len(b)+1), make([]int, len(b)+1), make([]int, len(b)+1)
	for j := range prev {
		prev[j] = j
	}
	for i := 1; i <= len(a); i++ {
		cur[0] = i
		for j := 1; j <= len(b); j++ {
			cur[j] = editStep(a, b, i, j, prev2, prev, cur)
		}
		prev2, prev, cur = prev, cur, prev2
	}
	return prev[len(b)]
}

func editStep(a, b string, i, j int, prev2, prev, cur []int) int {
	cost := 1
	if a[i-1] == b[j-1] {
		cost = 0
	}
	d := min(prev[j]+1, cur[j-1]+1, prev[j-1]+cost)
	if i > 1 && j > 1 && a[i-1] == b[j-2] && a[i-2] == b[j-1] {
		d = min(d, prev2[j-2]+1)
	}
	return d
}

// entry é um jogo pedido numa sugestão.
type entry struct {
	key      string
	spelling string
	sug      Suggestion
}

// groupSuggestions monta a lista do time a partir das sugestões, da mais nova
// para a mais antiga.
func groupSuggestions(list []Suggestion) []GameGroup {
	entries := splitEntries(list)
	groups := make([]GameGroup, 0)
	for _, members := range mergeTypos(entries) {
		groups = append(groups, buildGroup(members))
	}
	slices.SortStableFunc(groups, compareGroups)
	return groups
}

// splitEntries separa os jogos de cada sugestão. Um trecho só com espaços
// ("Fortnite Minecraft") vira dois jogos se cada parte é um jogo que alguém
// pediu sozinho; senão fica inteiro ("Roblox Studio").
func splitEntries(list []Suggestion) []entry {
	var pieces []entry
	known := map[string]bool{}
	for _, s := range list {
		for _, name := range splitGames(s.Game) {
			if key := gameKey(name); key != "" {
				pieces = append(pieces, entry{key: key, spelling: name, sug: s})
				known[key] = true
			}
		}
	}
	var out []entry
	for _, p := range pieces {
		for _, name := range splitKnown(p.spelling, known) {
			out = append(out, entry{key: gameKey(name), spelling: name, sug: p.sug})
		}
	}
	return out
}

// splitKnown: as palavras de name divididas em jogos conhecidos, se der para
// dividir todas (ao menos dois); senão o próprio name.
func splitKnown(name string, known map[string]bool) []string {
	words := strings.Fields(name)
	if len(words) < 2 {
		return []string{name}
	}
	if parts := segment(words, known); len(parts) >= 2 {
		return parts
	}
	return []string{name}
}

// segment divide words em dois ou mais trechos que são jogos conhecidos, com
// o menor número de trechos; nil se não der (o trecho inteiro não conta: ele
// é o próprio pedido).
func segment(words []string, known map[string]bool) []string {
	best := make([][]string, len(words)+1)
	best[0] = []string{}
	for end := 1; end <= len(words); end++ {
		for start := 0; start < end; start++ {
			if best[start] == nil || (start == 0 && end == len(words)) {
				continue
			}
			part := strings.Join(words[start:end], " ")
			if known[gameKey(part)] && (best[end] == nil || len(best[start])+1 < len(best[end])) {
				best[end] = append(slices.Clone(best[start]), part)
			}
		}
	}
	return best[len(words)]
}

// mergeTypos junta as chaves iguais e as que só diferem por um erro de
// digitação, a partir das mais pedidas (o erro vai para o jogo certo).
func mergeTypos(entries []entry) [][]entry {
	byKey := map[string][]entry{}
	var keys []string
	for _, e := range entries {
		if _, seen := byKey[e.key]; !seen {
			keys = append(keys, e.key)
		}
		byKey[e.key] = append(byKey[e.key], e)
	}
	slices.SortStableFunc(keys, func(a, b string) int { return len(byKey[b]) - len(byKey[a]) })
	var roots []string
	members := map[string][]entry{}
	for _, key := range keys {
		root := findRoot(roots, key)
		if root == "" {
			roots, root = append(roots, key), key
		}
		members[root] = append(members[root], byKey[key]...)
	}
	out := make([][]entry, 0, len(roots))
	for _, root := range roots {
		out = append(out, members[root])
	}
	return out
}

func findRoot(roots []string, key string) string {
	for _, root := range roots {
		if sameGameTypo(root, key) {
			return root
		}
	}
	return ""
}

// buildGroup: o nome mais usado, as outras grafias, quem pediu e quando.
func buildGroup(members []entry) GameGroup {
	slices.SortStableFunc(members, func(a, b entry) int { return b.sug.CreatedAt.Compare(a.sug.CreatedAt) })
	g := GameGroup{Requests: len(members), LastAt: members[0].sug.CreatedAt, Suggesters: []Person{}}
	seen := map[string]bool{}
	for _, m := range members {
		if seen[m.sug.UserID] {
			continue
		}
		seen[m.sug.UserID] = true
		g.People++
		if len(g.Suggesters) < maxSuggesters {
			g.Suggesters = append(g.Suggesters, Person{UserID: m.sug.UserID, Username: m.sug.Username, DisplayName: m.sug.DisplayName})
		}
	}
	game, others := spellings(members)
	g.Game, g.Spellings = capitalize(game), others
	return g
}

// capitalize: a primeira letra em maiúscula ("free fire" vira "Free fire").
func capitalize(s string) string {
	for i, r := range s {
		return strings.ToUpper(string(r)) + s[i+len(string(r)):]
	}
	return s
}

// spellings: a grafia mais usada (sem diferenciar maiúscula; vale a forma
// mais comum; no empate, a mais longa) e as outras.
func spellings(members []entry) (string, []string) {
	count := map[string]int{}
	form := map[string]map[string]int{}
	var order []string
	for _, m := range members {
		low := strings.ToLower(m.spelling)
		if count[low] == 0 {
			order = append(order, low)
			form[low] = map[string]int{}
		}
		count[low]++
		form[low][m.spelling]++
	}
	slices.SortStableFunc(order, func(a, b string) int {
		if count[a] != count[b] {
			return count[b] - count[a]
		}
		return len(b) - len(a)
	})
	others := []string{}
	for _, low := range order[1:] {
		if len(others) < maxSpellings {
			others = append(others, mostUsed(form[low]))
		}
	}
	return mostUsed(form[order[0]]), others
}

func mostUsed(forms map[string]int) string {
	best := ""
	for f, n := range forms {
		if best == "" || n > forms[best] || (n == forms[best] && f < best) {
			best = f
		}
	}
	return best
}

// compareGroups: mais pessoas, depois mais pedidos, depois o pedido mais recente.
func compareGroups(a, b GameGroup) int {
	if a.People != b.People {
		return b.People - a.People
	}
	if a.Requests != b.Requests {
		return b.Requests - a.Requests
	}
	return b.LastAt.Compare(a.LastAt)
}
