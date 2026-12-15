package admin

import (
	"regexp"
	"strconv"
	"strings"
	"unicode/utf8"
)

// searchKind: como o texto digitado na busca é lido.
type searchKind int

const (
	searchAll   searchKind = iota // vazio: as mais recentes
	searchID                      // um uuid: a conta ou o servidor com esse id
	searchEmail                   // tem @: o e-mail exato (sem diferenciar caixa)
	searchText                    // o resto: trecho do nome (ILIKE, curingas escapados)
)

const (
	// maxSearchLen: runas do texto da busca que contam.
	maxSearchLen = 100
	// maxPage: teto da paginação por OFFSET (a busca é para achar alguém, não para varrer).
	maxPage = 200
)

type search struct {
	kind searchKind
	arg  string
}

var uuidRE = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

// parseSearch lê o texto da busca. "@fulano" (como o app mostra o usuário) é
// busca por nome; e-mail é o que tem texto antes do @.
func parseSearch(raw string) search {
	q := truncate(strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(raw), "@")), maxSearchLen)
	switch {
	case q == "":
		return search{kind: searchAll}
	case uuidRE.MatchString(q):
		return search{kind: searchID, arg: normalID(q)}
	case strings.Contains(q, "@"):
		return search{kind: searchEmail, arg: q}
	}
	return search{kind: searchText, arg: "%" + likeEscaper.Replace(q) + "%"}
}

func truncate(s string, n int) string {
	if utf8.RuneCountInString(s) <= n {
		return s
	}
	return string([]rune(s)[:n])
}

// pageNumber: ?pagina= da URL (1 se inválida, no máximo maxPage).
func pageNumber(raw string) int {
	n, err := strconv.Atoi(raw)
	if err != nil || n < 1 {
		return 1
	}
	return min(n, maxPage)
}

// pageOf: a consulta pede size+1 linhas; a sobra diz se há mais.
func pageOf[T any](rows []T, size int) ([]T, bool) {
	if rows == nil {
		rows = []T{}
	}
	if len(rows) > size {
		return rows[:size], true
	}
	return rows, false
}
