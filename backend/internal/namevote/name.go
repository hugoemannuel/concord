package namevote

import (
	"strings"
	"unicode"
	"unicode/utf8"
)

const (
	minNameRunes = 2
	maxNameRunes = 24
)

// CleanName tira os espaços das pontas, junta os repetidos e confere o nome:
// 2 a 24 caracteres, só letras, números, espaço, hífen e apóstrofo.
func CleanName(raw string) (string, error) {
	name := strings.Join(strings.Fields(raw), " ")
	n := utf8.RuneCountInString(name)
	if n < minNameRunes || n > maxNameRunes {
		return "", ErrInvalidName
	}
	for _, r := range name {
		if !allowedRune(r) {
			return "", ErrInvalidName
		}
	}
	return name, nil
}

func allowedRune(r rune) bool {
	return unicode.IsLetter(r) || unicode.IsDigit(r) || r == ' ' || r == '-' || r == '\''
}

// accents: as letras com acento do português (e vizinhas) sem o acento.
var accents = strings.NewReplacer(
	"á", "a", "à", "a", "â", "a", "ã", "a", "ä", "a",
	"é", "e", "è", "e", "ê", "e", "ë", "e",
	"í", "i", "ì", "i", "î", "i", "ï", "i",
	"ó", "o", "ò", "o", "ô", "o", "õ", "o", "ö", "o",
	"ú", "u", "ù", "u", "û", "u", "ü", "u",
	"ç", "c", "ñ", "n",
	" ", "", "-", "", "'", "",
)

// NameKey identifica o nome sem diferenciar maiúscula, acento, espaço, hífen
// e apóstrofo: "Pé de Moleque" e "pe-de-moleque" são o mesmo nome.
func NameKey(name string) string {
	return accents.Replace(strings.ToLower(name))
}
