package scrub

import (
	"bytes"
	"encoding/binary"
)

const (
	orientationTag = 0x0112
	ifdEntrySize   = 12
	exifPrefix     = "Exif\x00\x00"
)

// Orientation lê de um EXIF (a partir do "II" ou "MM") como girar a imagem, de 1 a 8. Sem
// anotação, 1.
func Orientation(tiff []byte) int {
	if len(tiff) < 8 {
		return 1
	}
	var order binary.ByteOrder = binary.BigEndian
	if bytes.HasPrefix(tiff, []byte("II")) {
		order = binary.LittleEndian
	}
	start := int64(order.Uint32(tiff[4:]))
	if start+2 > int64(len(tiff)) {
		return 1
	}
	entries := tiff[start+2:]
	for n := order.Uint16(tiff[start:]); n > 0 && len(entries) >= ifdEntrySize; n-- {
		if value := int(order.Uint16(entries[8:])); order.Uint16(entries) == orientationTag && value >= 1 && value <= 8 {
			return value
		}
		entries = entries[ifdEntrySize:]
	}
	return 1
}

const blankExifSize = 26

// blankExif é um EXIF só com a rotação.
func blankExif(turn int) []byte {
	return []byte("MM\x00*\x00\x00\x00\x08" + "\x00\x01" +
		"\x01\x12\x00\x03\x00\x00\x00\x01\x00" + string(rune(turn)) + "\x00\x00" + "\x00\x00\x00\x00")
}

// rewriteExif troca o EXIF que ocupa n bytes em off por um só com a rotação.
func (s *scrubber) rewriteExif(off, n int64) {
	now := s.at(off, int(min(n, s.size-off, windowSize)))
	s.keepTurn(off, n, now[:exifStart(now)], now)
}

// exifStart: alguns programas repetem o "Exif\0\0" do JPEG antes do EXIF.
func exifStart(data []byte) int {
	if bytes.HasPrefix(data, []byte(exifPrefix)) {
		return len(exifPrefix)
	}
	return 0
}

// keepTurn grava em off prefix, que é o começo de now, e um EXIF com a rotação que vem depois dele
// em now. Não coube: só zeros.
func (s *scrubber) keepTurn(off, n int64, prefix, now []byte) {
	blank := append(bytes.Clone(prefix), blankExif(Orientation(now[len(prefix):]))...)
	if int64(len(blank)) > n {
		blank = nil
	}
	s.rewrite(off, n, blank, 0)
}
