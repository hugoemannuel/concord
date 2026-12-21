package invitelink

import (
	"regexp"
	"strings"
)

// Tamanho do nome do link, com os hífens.
const (
	MinName = 3
	MaxName = 25
)

// Letras minúsculas sem acento, números e hífen (sem hífen no começo, no fim
// ou dobrado).
var namePattern = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)

// reservedWords: nomes que passariam pela própria Salinha ou por uma rota do
// app. Uma combinação só delas também é recusada (suporte-salinha).
var reservedWords = []string{
	"salinha", "salinhas", "concord", "maestro", "bot",
	"admin", "admins", "administrador", "administracao", "adm", "root", "sistema",
	"mod", "moderador", "moderacao", "staff", "equipe",
	"suporte", "support", "ajuda", "help", "oficial", "official", "seguranca",
	"api", "app", "web", "www", "site", "status", "download",
	"convite", "convites", "invite", "invites", "visita", "login", "register", "cadastro", "conta",
	"termos", "privacidade", "apoio",
}

// CodeOf é a chave da busca: o nome sem hífen e em maiúsculas, como o app manda
// qualquer código. turma-da-bia e turmadabia são o mesmo nome.
func CodeOf(name string) string {
	return strings.ToUpper(strings.ReplaceAll(name, "-", ""))
}

// CleanName apara e confere o nome pedido (ErrInvalidName, ErrReservedName).
func CleanName(raw string) (string, error) {
	name := strings.ToLower(strings.TrimSpace(raw))
	if len(name) < MinName || len(name) > MaxName || !namePattern.MatchString(name) {
		return "", ErrInvalidName
	}
	plain := strings.ReplaceAll(name, "-", "")
	if len(plain) < MinName {
		return "", ErrInvalidName
	}
	if onlyReserved(plain) {
		return "", ErrReservedName
	}
	return name, nil
}

// onlyReserved: o texto é uma palavra reservada ou várias emendadas.
func onlyReserved(text string) bool {
	reachable := make([]bool, len(text)+1)
	reachable[0] = true
	for start := range text {
		if !reachable[start] {
			continue
		}
		for _, word := range reservedWords {
			if strings.HasPrefix(text[start:], word) {
				reachable[start+len(word)] = true
			}
		}
	}
	return reachable[len(text)]
}

// oldCodePattern: o formato do código permanente (8 letras e números, sem 0, 1, O,
// I e L) com um número antes de alguma letra.
var oldCodePattern = regexp.MustCompile(`^[A-HJKMNP-Z2-9]*[2-9][A-HJKMNP-Z2-9]*[A-HJKMNP-Z][2-9]*$`)

const oldCodeLength = 8

// looksLikeOldCode: parece um código sorteado. Os que foram trocados antes de
// existir a tabela de aposentados (retired_invite_codes) não estão gravados em
// lugar nenhum, e um link antigo não pode abrir outro servidor. Número só no fim
// passa (gamers23): quase nenhum código sai assim, e muito nome é assim.
func looksLikeOldCode(code string) bool {
	return len(code) == oldCodeLength && oldCodePattern.MatchString(code)
}
