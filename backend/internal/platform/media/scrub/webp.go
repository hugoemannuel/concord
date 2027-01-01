package scrub

import "encoding/binary"

// webp anda de bloco em bloco: nome, tamanho e conteúdo, sempre em posição par. Os blocos ficam
// (o cabeçalho VP8X diz que existem), com o conteúdo apagado.
func (s *scrubber) webp() {
	const start, head = 12, 8
	end := head + int64(binary.LittleEndian.Uint32(s.at(4, 4)))
	if end < start+head {
		return
	}
	for pos := int64(start); pos < end; {
		block := s.at(pos, head)
		if block == nil {
			break
		}
		size := int64(binary.LittleEndian.Uint32(block[4:]))
		switch string(block[:4]) {
		case "EXIF":
			s.rewriteExif(pos+head, size)
		case "XMP ":
			s.rewrite(pos+head, size, nil, ' ')
		case "C2PA":
			s.rewrite(pos+head, size, nil, 0)
		}
		pos += head + size + size&1
	}
	s.endAt(end)
}
