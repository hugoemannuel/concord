package typingstyle

import (
	"errors"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"

	"gin-quickstart/backend/internal/user"
)

// MaxTextLength: caracteres da frase escrita pela pessoa (a tabela confere igual).
const MaxTextLength = 40

// maxMarks: acentos seguidos na mesma letra. Mais que isso é texto empilhado,
// que cobre as linhas vizinhas.
const maxMarks = 2

var (
	ErrTextTooLong = errors.New("a frase pode ter até 40 caracteres")
	ErrTextChars   = errors.New("a frase tem quebra de linha ou caractere invisível")
	ErrTextLink    = errors.New("a frase não pode ter link")
	ErrTextFormat  = errors.New("a frase não pode ter menção, formatação nem emoji de servidor")
	ErrTextOthers  = errors.New("a frase não pode parecer que outra pessoa está digitando")
)

var (
	// "://", "algo.com", "discord.gg/x" e IP. "calma... já vai" e "3.5" passam.
	linkPattern = regexp.MustCompile(`://|[\p{L}\p{N}-]\.\p{L}{2,}|\d+\.\d+\.\d+\.\d+`)
	// :nome: de emoji de servidor (com letra: "10:30:15" passa).
	emojiPattern = regexp.MustCompile(`:\w*[A-Za-z_]\w*:`)
	// "Ana" + "e Bia estão digitando" (ou ", Bia") seria igual ao aviso de duas pessoas.
	othersPattern = regexp.MustCompile(`(?i)^[,;&+]|t[aã]o digitando`)
)

// formatChars: menção (@, #, <…>) e markdown.
const formatChars = "@#<>*_~`|[]\\"

// CleanText arruma e confere a frase escrita pela pessoa: uma linha, só texto,
// até MaxTextLength caracteres. Vazia (ou só espaço) devolve "".
func CleanText(raw string) (string, error) {
	if strings.TrimSpace(raw) == "" {
		return "", nil
	}
	if strings.ContainsFunc(raw, notText) || user.CheckNameChars(raw) != nil || hasStrayMark(raw) {
		return "", ErrTextChars
	}
	text := strings.Join(strings.Fields(raw), " ")
	if utf8.RuneCountInString(text) > MaxTextLength {
		return "", ErrTextTooLong
	}
	plain := foldWidth(text)
	if linkPattern.MatchString(plain) {
		return "", ErrTextLink
	}
	if strings.ContainsAny(plain, formatChars) || emojiPattern.MatchString(plain) {
		return "", ErrTextFormat
	}
	if othersPattern.MatchString(plain) {
		return "", ErrTextOthers
	}
	return text, nil
}

// notText: controle (quebra de linha, tab), uso privado e o marcador de objeto,
// que aparecem como nada ou como um quadrado.
func notText(r rune) bool {
	return unicode.IsControl(r) || unicode.Is(unicode.Co, r) || r == 0xFFFC
}

// hasStrayMark: acento sem letra antes (cobriria o nome da pessoa), acentos
// empilhados ou seletor de variação, que não aparece. O VS16 dos emojis passa:
// quem o confere é o user.CheckNameChars.
func hasStrayMark(s string) bool {
	const vs16, keycap = 0xFE0F, 0x20E3
	prev, marks := rune(0), 0
	for _, r := range s {
		switch {
		case r == vs16 || (r == keycap && prev == vs16):
			marks = 0
		case unicode.Is(unicode.Variation_Selector, r):
			return true
		case unicode.IsMark(r):
			marks++
			if marks > maxMarks || (marks == 1 && !unicode.IsLetter(prev)) {
				return true
			}
		default:
			marks = 0
		}
		prev = r
	}
	return false
}

// lookalikes: outras formas do ponto, da arroba e dos sinais de formatação.
var lookalikes = map[rune]rune{
	'。': '.', '｡': '.', '․': '.', '﹒': '.', '﹫': '@', '﹟': '#', '﹡': '*', '﹤': '<', '﹥': '>', '﹨': '\\',
}

// foldWidth troca as formas de largura cheia ("．", "＠") e as parecidas pelas
// comuns, só para conferir: visualmente são o mesmo link e a mesma menção.
func foldWidth(s string) string {
	return strings.Map(func(r rune) rune {
		if r >= 0xFF01 && r <= 0xFF5E {
			return r - 0xFEE0
		}
		if plain, ok := lookalikes[r]; ok {
			return plain
		}
		return r
	}, s)
}
