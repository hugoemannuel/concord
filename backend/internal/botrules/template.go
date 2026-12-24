package botrules

import (
	"fmt"
	"math/rand/v2"
	"regexp"
	"slices"
	"strconv"
	"strings"
)

// Os textos das regras têm variáveis entre chaves: "Oi, {usuario}!". O texto é
// lido uma vez só: o que uma variável traz nunca é lido de novo, então ninguém
// injeta variável escrevendo no chat.

// maxDepth: {aleatorio:...} dentro de {aleatorio:...}.
const maxDepth = 3

// Variáveis de nome fixo.
const (
	varUser         = "usuario"
	varUserName     = "usuario.nome"
	varServer       = "servidor"
	varServerCount  = "servidor.membros"
	varChannel      = "canal"
	varMessage      = "mensagem"
	varRandomMember = "membro.aleatorio"
	// Com argumento.
	varOption  = "opcao"
	varCounter = "contador"
	varNumber  = "numero"
	varRandom  = "aleatorio"
)

var fixedVars = []string{varUser, varUserName, varServer, varServerCount, varChannel, varMessage, varRandomMember}

// piece é um pedaço do texto: o que está escrito (name vazio) ou uma variável.
type piece struct {
	text string
	name string
	// arg: a opção ou o contador.
	arg      string
	min, max int
	choices  [][]piece
}

// parseTemplate lê um texto. O erro diz a primeira variável que não existe.
func parseTemplate(s string) ([]piece, error) { return parsePieces(s, 0) }

func parsePieces(s string, depth int) ([]piece, error) {
	var out []piece
	ends := closings(s)
	literal := 0
	for i := 0; i < len(s); i++ {
		end, opens := ends[i]
		if !opens {
			continue
		}
		p, ok, err := parseVar(s[i+1:end], depth)
		if err != nil {
			return nil, err
		}
		if !ok {
			continue
		}
		if i > literal {
			out = append(out, piece{text: s[literal:i]})
		}
		out = append(out, p)
		i, literal = end, end+1
	}
	if literal < len(s) {
		out = append(out, piece{text: s[literal:]})
	}
	return out, nil
}

// closings: a posição de cada chave aberta e a da que a fecha, numa passada só.
func closings(s string) map[int]int {
	ends := map[int]int{}
	var open []int
	for i := 0; i < len(s); i++ {
		switch {
		case s[i] == '{':
			open = append(open, i)
		case s[i] == '}' && len(open) > 0:
			ends[open[len(open)-1]] = i
			open = open[:len(open)-1]
		}
	}
	return ends
}

var (
	// looksLikeVar: escreveram uma variável (e não uma chave solta no texto).
	looksLikeVar  = regexp.MustCompile(`^[\p{L}_]+(\.[^\s{}]+)?(:.*)?$`)
	validCounter  = regexp.MustCompile(`^[-_\p{L}\p{N}]{1,32}$`)
	validInterval = regexp.MustCompile(`^(\d{1,9})-(\d{1,9})$`)
)

// parseVar lê o que está entre as chaves. ok falso: é texto comum.
func parseVar(inner string, depth int) (p piece, ok bool, err error) {
	name, arg, hasArg := strings.Cut(inner, ":")
	switch {
	case !hasArg && slices.Contains(fixedVars, inner):
		return piece{name: inner}, true, nil
	case !hasArg && strings.HasPrefix(inner, varOption+"."):
		return piece{name: varOption, arg: strings.TrimPrefix(inner, varOption+".")}, true, nil
	case hasArg && name == varCounter:
		return parseCounter(arg)
	case hasArg && name == varNumber:
		return parseInterval(arg)
	case hasArg && name == varRandom:
		return parseRandom(arg, depth)
	case looksLikeVar.MatchString(inner):
		return p, false, fmt.Errorf("a variável {%s} não existe; use %s", inner, varList)
	}
	return p, false, nil
}

const varList = "{usuario}, {usuario.nome}, {servidor}, {servidor.membros}, {canal}, {mensagem}, {membro.aleatorio}, {opcao.NOME}, {contador:NOME}, {numero:1-100} ou {aleatorio:a|b|c}"

func parseCounter(arg string) (piece, bool, error) {
	if !validCounter.MatchString(arg) {
		return piece{}, false, fmt.Errorf("{contador:%s}: o nome do contador tem de 1 a 32 letras, números, - ou _", arg)
	}
	return piece{name: varCounter, arg: strings.ToLower(arg)}, true, nil
}

func parseInterval(arg string) (piece, bool, error) {
	if m := validInterval.FindStringSubmatch(arg); m != nil {
		min, _ := strconv.Atoi(m[1])
		max, _ := strconv.Atoi(m[2])
		if min <= max {
			return piece{name: varNumber, min: min, max: max}, true, nil
		}
	}
	return piece{}, false, fmt.Errorf("{numero:%s}: use o menor e o maior, como {numero:1-100}", arg)
}

func parseRandom(arg string, depth int) (piece, bool, error) {
	if depth >= maxDepth {
		return piece{}, false, fmt.Errorf("{aleatorio:...} dentro de {aleatorio:...} demais")
	}
	p := piece{name: varRandom}
	for _, choice := range splitChoices(arg) {
		pieces, err := parsePieces(choice, depth+1)
		if err != nil {
			return piece{}, false, err
		}
		p.choices = append(p.choices, pieces)
	}
	return p, true, nil
}

// splitChoices separa por "|", menos dentro de outra variável.
func splitChoices(s string) []string {
	var out []string
	depth, start := 0, 0
	for i := 0; i < len(s); i++ {
		switch s[i] {
		case '{':
			depth++
		case '}':
			depth--
		case '|':
			if depth == 0 {
				out = append(out, s[start:i])
				start = i + 1
			}
		}
	}
	return append(out, s[start:])
}

// walk passa por todas as variáveis, também as de dentro de {aleatorio:...}.
func walk(pieces []piece, visit func(p piece)) {
	for _, p := range pieces {
		if p.name == "" {
			continue
		}
		visit(p)
		for _, choice := range p.choices {
			walk(choice, visit)
		}
	}
}

// expand monta o texto; value dá o valor das variáveis que não se resolvem aqui.
func expand(pieces []piece, value func(p piece) string) string {
	var b strings.Builder
	for _, p := range pieces {
		switch p.name {
		case "":
			b.WriteString(p.text)
		case varNumber:
			b.WriteString(strconv.Itoa(p.min + rand.IntN(p.max-p.min+1)))
		case varRandom:
			b.WriteString(expand(p.choices[rand.IntN(len(p.choices))], value))
		default:
			b.WriteString(value(p))
		}
	}
	return b.String()
}
