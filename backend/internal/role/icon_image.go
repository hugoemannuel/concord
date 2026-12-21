package role

import (
	"bytes"
	"encoding/binary"
	"image"
	_ "image/jpeg" // tamanho do JPEG
	_ "image/png"  // tamanho do PNG
	"io"

	"gin-quickstart/backend/internal/platform/media"
)

const (
	// MaxIconBytes é o tamanho máximo da imagem do ícone.
	MaxIconBytes int64 = 256 << 10
	// MaxIconSide é o maior lado aceito. O app manda bem menor; o limite impede
	// que uma imagem gigante e leve pese em quem abre o chat.
	MaxIconSide = 256
)

// webpHeader: quanto do começo do arquivo o tamanho do WEBP precisa.
const webpHeader = 30

// validIconType: PNG, JPEG ou WEBP parados, pelos bytes. Um ícone animado se
// mexeria em toda linha do chat.
func validIconType(head []byte) bool {
	kind, contentType, ok := media.Sniff(head, "")
	return ok && kind == media.KindImage && contentType != "image/gif" && !animated(head)
}

// webpAnimation: o bit de animação do WEBP estendido.
const webpAnimation = 0x02

// animated: PNG com o bloco acTL (vem antes da imagem) ou WEBP com animação.
func animated(head []byte) bool {
	if bytes.HasPrefix(head, []byte("RIFF")) {
		return len(head) > 20 && string(head[12:16]) == "VP8X" && head[20]&webpAnimation != 0
	}
	return bytes.HasPrefix(head, []byte("\x89PNG")) && bytes.Contains(head, []byte("acTL"))
}

// validIconSize: quadrada e de no máximo MaxIconSide.
func validIconSize(r io.Reader) bool {
	width, height, ok := imageSize(r)
	return ok && width == height && width > 0 && width <= MaxIconSide
}

// imageSize lê só o cabeçalho da imagem.
func imageSize(r io.Reader) (width, height int, ok bool) {
	head := make([]byte, webpHeader)
	n, _ := io.ReadFull(r, head)
	head = head[:n]
	if bytes.HasPrefix(head, []byte("RIFF")) {
		return webpSize(head)
	}
	config, _, err := image.DecodeConfig(io.MultiReader(bytes.NewReader(head), r))
	return config.Width, config.Height, err == nil
}

// webpSize: o tamanho nos três formatos do WEBP (com perda, sem perda e
// estendido); a biblioteca padrão não lê WEBP.
func webpSize(head []byte) (width, height int, ok bool) {
	if len(head) < webpHeader {
		return 0, 0, false
	}
	le := binary.LittleEndian
	switch string(head[12:16]) {
	case "VP8 ":
		return int(le.Uint16(head[26:]) & 0x3FFF), int(le.Uint16(head[28:]) & 0x3FFF), true
	case "VP8L":
		bits := le.Uint32(head[21:])
		return int(bits&0x3FFF) + 1, int(bits>>14&0x3FFF) + 1, true
	case "VP8X":
		return uint24(head[24:]) + 1, uint24(head[27:]) + 1, true
	}
	return 0, 0, false
}

func uint24(b []byte) int {
	return int(b[0]) | int(b[1])<<8 | int(b[2])<<16
}
