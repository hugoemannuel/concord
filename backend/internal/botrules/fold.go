package botrules

import (
	"strings"
	"unicode"
	"unicode/utf8"
)

// accents: as letras do português (e do espanhol) sem o acento.
var accents = strings.NewReplacer(
	"á", "a", "à", "a", "â", "a", "ã", "a", "ä", "a", "é", "e", "è", "e", "ê", "e", "ë", "e",
	"í", "i", "ì", "i", "î", "i", "ï", "i", "ó", "o", "ò", "o", "ô", "o", "õ", "o", "ö", "o",
	"ú", "u", "ù", "u", "û", "u", "ü", "u", "ç", "c", "ñ", "n",
)

// fold deixa o texto comparável: minúsculas, sem acento (junto da letra ou solto),
// sem caractere invisível e com um espaço só entre as palavras.
func fold(s string) string {
	s = strings.Map(func(r rune) rune {
		if unicode.Is(unicode.Mn, r) || unicode.Is(unicode.Cf, r) {
			return -1
		}
		return unicode.ToLower(r)
	}, s)
	return accents.Replace(strings.Join(strings.Fields(s), " "))
}

// matches diz se a mensagem dispara o gatilho. want já vem de fold.
func matches(kind, want, text string) bool {
	text = fold(text)
	switch kind {
	case MatchEquals:
		return text == want
	case MatchStartsWith:
		rest, ok := strings.CutPrefix(text, want)
		return ok && !splitsWord(want, rest)
	}
	return containsWords(text, want)
}

// containsWords acha want em text como palavra inteira: "oi" não está em "foi".
func containsWords(text, want string) bool {
	if want == "" {
		return false
	}
	for from := 0; ; {
		at := strings.Index(text[from:], want)
		if at < 0 {
			return false
		}
		at += from
		if !splitsWord(text[:at], want) && !splitsWord(want, text[at+len(want):]) {
			return true
		}
		_, size := utf8.DecodeRuneInString(text[at:])
		from = at + size
	}
}

// splitsWord: entre before e after o corte cai no meio de uma palavra.
func splitsWord(before, after string) bool {
	last, _ := utf8.DecodeLastRuneInString(before)
	first, _ := utf8.DecodeRuneInString(after)
	return before != "" && after != "" && isWord(last) && isWord(first)
}

func isWord(r rune) bool { return unicode.IsLetter(r) || unicode.IsDigit(r) || r == '_' }

// sameEmoji compara sem o seletor de variação ("❤" e "❤️" são o mesmo).
func sameEmoji(a, b string) bool {
	plain := func(s string) string { return strings.ReplaceAll(s, "\ufe0f", "") }
	return plain(a) == plain(b)
}
