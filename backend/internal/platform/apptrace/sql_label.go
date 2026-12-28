package apptrace

import "strings"

const maxIdentLen = 48

// SummarizeSQL gera um rótulo curto estilo Skylight ("SELECT FROM messages",
// "INSERT INTO users", "UPDATE channels", "DELETE FROM reactions", etc.).
func SummarizeSQL(normalized string) string {
	tokens := strings.Fields(normalized)
	if len(tokens) == 0 {
		return "SQL"
	}
	head := strings.ToUpper(strings.Trim(tokens[0], "(;"))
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
		// "FROM (SELECT ... FROM b)": a tabela é a de dentro.
		if strings.EqualFold(tokens[i], keyword) && !strings.HasPrefix(tokens[i+1], "(") {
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

// summarizeCTE rotula pelo comando principal: o primeiro fora dos parênteses.
func summarizeCTE(tokens []string) string {
	depth := 0
	for i, tok := range tokens {
		if i > 0 && depth == 0 && isMainCommand(tok) {
			return "WITH · " + SummarizeSQL(strings.Join(tokens[i:], " "))
		}
		depth += strings.Count(tok, "(") - strings.Count(tok, ")")
	}
	return "WITH"
}

func isMainCommand(tok string) bool {
	switch strings.ToUpper(tok) {
	case "SELECT", "INSERT", "UPDATE", "DELETE":
		return true
	default:
		return false
	}
}

func cleanIdent(tok string) string {
	return cutUTF8(strings.Trim(tok, `"(),;`), maxIdentLen)
}
