package richmessage

import (
	"regexp"
	"strings"
)

// maxFallback: o texto de uma mensagem vai até 4.000 letras no banco.
const maxFallback = 4000

// imageOnly é a reserva do embed que só tem imagem (o mesmo rótulo da prévia das
// conversas).
const imageOnly = "🖼️ Imagem"

// Fallback é o texto no lugar do embed para quem não o desenha: o app antigo, a
// notificação, a resposta, a busca. É o título e a descrição do primeiro; sem
// eles, o que houver. "" só sem embeds.
func Fallback(embeds []Embed) string {
	if len(embeds) == 0 {
		return ""
	}
	first := embeds[0]
	text := joinLines(first.Title, first.Description)
	if text == "" {
		text = joinLines(first.texts()...)
	}
	if text == "" {
		return imageOnly
	}
	return cut(muteMentions(maskedLink.ReplaceAllString(text, "$1")), maxFallback)
}

// PlainText é tudo que se lê nos embeds (a prova de uma denúncia).
func PlainText(embeds []Embed) string {
	var parts []string
	for _, e := range embeds {
		parts = append(parts, e.texts()...)
	}
	return joinLines(parts...)
}

// maskedLink: "[texto](https://...)". O markdown do chat não tem esse formato: na
// reserva fica só o texto.
var maskedLink = regexp.MustCompile(`\[([^\[\]]+)\]\(https?://[^\s()]+\)`)

func joinLines(parts ...string) string {
	var kept []string
	for _, p := range parts {
		if p != "" {
			kept = append(kept, p)
		}
	}
	return strings.Join(kept, "\n")
}

func cut(s string, max int) string {
	if r := []rune(s); len(r) > max {
		return string(r[:max-1]) + "…"
	}
	return s
}

// mention: "@palavra" que abre uma menção (a regra de message.opensToken).
var mention = regexp.MustCompile("(^|[\\s(\\[{,;:!?\"'<*~“‘«])@([\\p{L}\\p{N}_])")

// MuteMentions tira a força das menções de um texto que veio de uma pessoa e vai
// sair em nome de um bot: continua legível e não avisa ninguém.
func MuteMentions(s string) string { return strings.ReplaceAll(s, "@", "@\u200b") }

// muteMentions põe um espaço invisível depois do "@": embed não menciona
// ninguém, e o app antigo procura "@nick" no texto para tocar o aviso.
func muteMentions(s string) string {
	return mention.ReplaceAllString(s, "$1@\u200b$2")
}
