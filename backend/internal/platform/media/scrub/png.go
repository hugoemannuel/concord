package scrub

import (
	"encoding/binary"
	"hash/crc32"
)

const pngSignature = "\x89PNG\r\n\x1a\n"

// pngBlank é o nome do bloco apagado: um nome particular e opcional, que todo leitor pula. Um
// bloco de texto vazio seria inválido.
const pngBlank = "paDd"

// pngNotes são os blocos que não desenham a imagem: textos, EXIF (com o nome de antes do padrão
// também) e a ficha de origem C2PA. O pngBlank entra para terminar uma limpeza interrompida.
var pngNotes = map[string]bool{
	"tEXt": true, "zTXt": true, "iTXt": true, "eXIf": true, "exIf": true, "zxIf": true, "caBX": true, pngBlank: true,
}

// png anda de bloco em bloco: tamanho, nome, conteúdo e CRC.
func (s *scrubber) png() {
	for pos := int64(len(pngSignature)); ; {
		head := s.at(pos, 8)
		if head == nil {
			return
		}
		size := int64(binary.BigEndian.Uint32(head))
		name := string(head[4:])
		next := pos + 12 + size
		switch {
		case name == "IEND":
			s.endAt(next)
			return
		case name == "eXIf" && size >= blankExifSize:
			s.rewriteExif(pos+8, size)
			s.pngChecksum(pos+4, size+4)
		case pngNotes[name]:
			s.rewrite(pos+4, size+4, []byte(pngBlank), 0)
			s.pngChecksum(pos+4, size+4)
		}
		pos = next
	}
}

// pngChecksum refaz o CRC que vem depois dos n bytes de off (nome e conteúdo do bloco).
func (s *scrubber) pngChecksum(off, n int64) {
	end := off + n
	if end+4 > s.size {
		return
	}
	sum := uint32(0)
	for off < end {
		data := s.at(off, int(min(end-off, stepSize)))
		if data == nil {
			return
		}
		sum = crc32.Update(sum, crc32.IEEETable, data)
		off += int64(len(data))
	}
	s.rewrite(end, 4, binary.BigEndian.AppendUint32(nil, sum), 0)
}
