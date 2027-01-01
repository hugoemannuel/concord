package scrub

import (
	"bytes"
	"encoding/binary"
	"testing"
)

// scanTIFF: um TIFF com GPS, XMP e IPTC no primeiro diretório e a imagem no segundo.
func scanTIFF(order binary.AppendByteOrder) []byte {
	out := phoneExif(order, 6)
	second := uint32(len(out))
	order2 := order.(binary.ByteOrder)
	order2.PutUint32(out[8+2+3*ifdEntrySize:], second)
	row := func(tag, kind uint16, count, value uint32) {
		out = order.AppendUint16(order.AppendUint16(out, tag), kind)
		out = order.AppendUint32(order.AppendUint32(out, count), value)
	}
	const rows = 5
	values := second + 2 + rows*ifdEntrySize + 4
	out = order.AppendUint16(out, rows)
	row(tiffXMP, 1, uint32(len(secret)), values)
	row(273, 4, 1, values+2*uint32(len(secret))) // onde estão os pixels
	row(tiffIPTC, 4, 1, 0x31323334)              // coube na linha
	row(tiffPhotoshop, 7, uint32(len(secret)), values+uint32(len(secret)))
	row(tiffGPS, 5, 1, 0) // ponteiro que não é ponteiro: fica
	out = order.AppendUint32(out, 0)
	return append(append(append(out, secret...), secret...), "pixels!"...)
}

func TestTIFF(t *testing.T) {
	for _, order := range []binary.AppendByteOrder{binary.BigEndian, binary.LittleEndian} {
		dirty := scanTIFF(order)
		out, found := clean(t, dirty, CutTail)
		if found.Format != "tiff" || !found.Location || len(out) != len(dirty) {
			t.Errorf("%v: %+v", order, found)
		}
		if got := Orientation(out); got != 6 {
			t.Errorf("%v: a rotação 6 virou %d", order, got)
		}
		gps := out[50:80]
		if len(bytes.Trim(gps, "\x00")) > 0 || bytes.Contains(out[87:111], []byte(secret[:3])) {
			t.Errorf("%v: sobrou GPS: %q", order, out[50:111])
		}
		if bytes.Contains(out[111:], []byte(secret)) || bytes.Contains(out, []byte("1234")) || bytes.Contains(out, []byte("4321")) {
			t.Errorf("%v: sobrou XMP ou IPTC", order)
		}
		// O aparelho fica: é um arquivo para editar, e só o lugar e os textos saem.
		if !bytes.HasSuffix(out, []byte("pixels!")) || string(out[80:87]) != secret {
			t.Errorf("%v: mexeu no que não devia", order)
		}
	}
}

func TestTIFFQuebrado(t *testing.T) {
	data := scanTIFF(binary.LittleEndian)
	for cut := 12; cut < len(data); cut++ {
		clean(t, data[:cut], CutTail)
	}
	// Um diretório que aponta para ele mesmo não prende.
	clean(t, []byte("MM\x00*\x00\x00\x00\x08\x00\x00\x00\x00\x00\x08"), CutTail)
}
