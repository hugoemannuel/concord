package media

// webpAnimationFlag é o bit de animação do cabeçalho VP8X do WebP estendido.
const (
	webpFlagsAt       = 20
	webpAnimationFlag = 0x02
)

// IsAnimated diz se a imagem se mexe, pelos primeiros bytes (SniffLen) e o tipo
// que o Sniff deu. GIF conta sempre: um quadro só se comporta como parado, e
// tratá-lo como animado não muda nada para quem vê.
func IsAnimated(head []byte, contentType string) bool {
	switch contentType {
	case "image/gif":
		return true
	case "image/webp":
		return len(head) > webpFlagsAt && string(head[12:16]) == "VP8X" && head[webpFlagsAt]&webpAnimationFlag != 0
	}
	return false
}
