// Package apptrace mede pedidos HTTP e queries SQL em memória para a aba
// Desempenho do painel do time (docs/adr/0141-observabilidade-de-queries-e-render.md).
package apptrace

import (
	"strings"
	"unicode"
)

const maxSQLLen = 500

// NormalizeSQL remove comentários, normaliza espaços e troca literais de texto
// e números soltos por "?" (preservando placeholders $1, $2). Corta em 500
// caracteres para nunca guardar SQL gigante.
func NormalizeSQL(raw string) string {
	noComments := stripComments(raw)
	replaced := replaceLiterals(noComments)
	collapsed := strings.Join(strings.Fields(replaced), " ")
	if len(collapsed) > maxSQLLen {
		return collapsed[:maxSQLLen]
	}
	return collapsed
}

func stripComments(s string) string {
	var b strings.Builder
	b.Grow(len(s))
	i := 0
	for i < len(s) {
		switch {
		case s[i] == '-' && i+1 < len(s) && s[i+1] == '-':
			i = skipLineComment(s, i+2)
			b.WriteByte(' ')
		case s[i] == '/' && i+1 < len(s) && s[i+1] == '*':
			i = skipBlockComment(s, i+2)
			b.WriteByte(' ')
		case s[i] == '\'':
			end := scanQuoted(s, i)
			b.WriteString(s[i:end])
			i = end
		default:
			b.WriteByte(s[i])
			i++
		}
	}
	return b.String()
}

func skipLineComment(s string, i int) int {
	for i < len(s) && s[i] != '\n' {
		i++
	}
	return i
}

func skipBlockComment(s string, i int) int {
	for i+1 < len(s) {
		if s[i] == '*' && s[i+1] == '/' {
			return i + 2
		}
		i++
	}
	return len(s)
}

func scanQuoted(s string, start int) int {
	i := start + 1
	for i < len(s) {
		if s[i] == '\'' {
			if i+1 < len(s) && s[i+1] == '\'' {
				i += 2
				continue
			}
			return i + 1
		}
		i++
	}
	return len(s)
}

func replaceLiterals(s string) string {
	var b strings.Builder
	b.Grow(len(s))
	i := 0
	for i < len(s) {
		if s[i] == '\'' {
			b.WriteByte('?')
			i = scanQuoted(s, i)
			continue
		}
		if isStandaloneNumber(s, i) {
			b.WriteByte('?')
			i = skipNumber(s, i)
			continue
		}
		b.WriteByte(s[i])
		i++
	}
	return b.String()
}

func isStandaloneNumber(s string, i int) bool {
	if !isASCII(s[i], unicode.IsDigit) {
		return false
	}
	if i == 0 {
		return true
	}
	prev := s[i-1]
	if prev == '$' || prev == '_' || isWordChar(prev) {
		return false
	}
	return true
}

func skipNumber(s string, i int) int {
	for i < len(s) && (s[i] >= '0' && s[i] <= '9' || s[i] == '.') {
		i++
	}
	return i
}

func isWordChar(b byte) bool {
	return (b >= 'a' && b <= 'z') || (b >= 'A' && b <= 'Z') || (b >= '0' && b <= '9') || b == '_'
}

func isASCII(b byte, check func(rune) bool) bool {
	return b < 128 && check(rune(b))
}

// SummarizeSQL gera um rótulo curto estilo Skylight ("SELECT FROM messages",
// "INSERT INTO users", "UPDATE channels", "DELETE FROM reactions", etc.).
func SummarizeSQL(normalized string) string {
	tokens := strings.Fields(normalized)
	if len(tokens) == 0 {
		return "SQL"
	}
	head := strings.ToUpper(tokens[0])
	switch head {
	case "SELECT":
		return labelWithKeyword(tokens, "SELECT FROM ", "FROM")
	case "INSERT":
		return labelWithKeyword(tokens, "INSERT INTO ", "INTO")
	case "UPDATE":
		return labelNext(tokens, "UPDATE ")
	case "DELETE":
		return labelWithKeyword(tokens, "DELETE FROM ", "FROM")
	case "WITH":
		return summarizeCTE(tokens)
	default:
		return head
	}
}

func labelWithKeyword(tokens []string, prefix, keyword string) string {
	for i := 1; i+1 < len(tokens); i++ {
		if strings.EqualFold(tokens[i], keyword) {
			return prefix + cleanIdent(tokens[i+1])
		}
	}
	return strings.TrimSpace(prefix)
}

func labelNext(tokens []string, prefix string) string {
	if len(tokens) < 2 {
		return strings.TrimSpace(prefix)
	}
	idx := 1
	if strings.EqualFold(tokens[idx], "ONLY") && idx+1 < len(tokens) {
		idx++
	}
	return prefix + cleanIdent(tokens[idx])
}

func summarizeCTE(tokens []string) string {
	for i := 1; i < len(tokens); i++ {
		up := strings.ToUpper(tokens[i])
		if up == "SELECT" || up == "INSERT" || up == "UPDATE" || up == "DELETE" {
			return "WITH " + up
		}
	}
	return "WITH"
}

func cleanIdent(tok string) string {
	tok = strings.Trim(tok, `"(),;`)
	if len(tok) > 48 {
		return tok[:48]
	}
	return tok
}
