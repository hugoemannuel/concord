package scrub

import (
	"bytes"
	"encoding/binary"
)

// Marcadores do JPEG (o byte depois do 0xFF).
const (
	jpegTemp     = 0x01
	jpegRestart0 = 0xd0
	jpegEnd      = 0xd9
	jpegScan     = 0xda
	jpegApp0     = 0xe0
	jpegExif     = 0xe1
	jpegICC      = 0xe2
	jpegAdobe    = 0xee
	jpegApp15    = 0xef
	jpegNote     = 0xfe
)

// jpeg anda de marcador em marcador, como os navegadores: bytes soltos entre dois blocos são
// pulados (e aqui viram enchimento), e arquivo cortado no meio dos pixels vale até onde vai.
func (s *scrubber) jpeg() {
	scanned, inPixels := false, false
	for pos := int64(2); ; {
		mark, kind := s.jpegMarker(pos)
		if mark < 0 {
			return
		}
		if !inPixels {
			s.rewrite(pos, mark-pos, nil, 0xff)
		}
		if kind == jpegEnd && scanned {
			s.endAt(mark + 2)
			return
		}
		if kind == jpegTemp || kind >= jpegRestart0 && kind <= jpegEnd {
			pos = mark + 2 // marcador sem conteúdo
			continue
		}
		size := s.at(mark+2, 2)
		if size == nil {
			return
		}
		body := max(0, int64(binary.BigEndian.Uint16(size))-2)
		s.jpegBlock(kind, mark+4, body)
		pos = mark + 4 + body
		inPixels = kind == jpegScan
		scanned = scanned || inPixels
	}
}

// jpegMarker acha o próximo marcador: 0xFF seguido do que não é 0 (um 0xFF dos pixels) nem outro
// 0xFF (enchimento). -1: acabou o arquivo.
func (s *scrubber) jpegMarker(pos int64) (int64, byte) {
	for {
		data := s.from(pos, 2)
		if data == nil {
			return -1, 0
		}
		for i := 0; i+1 < len(data); i++ {
			next := bytes.IndexByte(data[i:len(data)-1], 0xff)
			if next < 0 {
				break
			}
			i += next
			if data[i+1] != 0 && data[i+1] != 0xff {
				return pos + int64(i), data[i+1]
			}
		}
		pos += int64(len(data) - 1)
	}
}

// jpegBlock apaga o conteúdo do bloco que não desenha a imagem.
func (s *scrubber) jpegBlock(kind byte, off, n int64) {
	if n == 0 || kind != jpegNote && (kind < jpegApp0 || kind > jpegApp15) {
		return
	}
	head := s.at(off, int(min(n, s.size-off, 12)))
	switch {
	case kind == jpegExif && bytes.HasPrefix(head, []byte(exifPrefix)):
		s.rewriteExif(off, n)
	case !jpegKeeps(kind, head):
		s.rewrite(off, n, nil, 0)
	}
}

// jpegKeeps: dos blocos de aplicativo, só o JFIF, o perfil de cor e o da Adobe (que diz o espaço
// de cor) mudam como a imagem aparece.
func jpegKeeps(kind byte, head []byte) bool {
	switch kind {
	case jpegApp0:
		return bytes.HasPrefix(head, []byte("JFIF\x00")) || bytes.HasPrefix(head, []byte("JFXX\x00"))
	case jpegICC:
		return bytes.HasPrefix(head, []byte("ICC_PROFILE\x00"))
	case jpegAdobe:
		return bytes.HasPrefix(head, []byte("Adobe"))
	}
	return false
}
