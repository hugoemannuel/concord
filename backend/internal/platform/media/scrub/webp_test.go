package scrub

import (
	"bytes"
	"encoding/binary"
	"strings"
	"testing"
)

func riffChunk(name, body string) []byte {
	out := append(binary.LittleEndian.AppendUint32([]byte(name), uint32(len(body))), body...)
	return append(out, make([]byte, len(body)&1)...)
}

func webpWith(chunks ...[]byte) []byte {
	body := bytes.Join(chunks, nil)
	out := append([]byte("RIFF"), binary.LittleEndian.AppendUint32(nil, uint32(len(body)+4))...)
	return append(append(out, "WEBP"...), body...)
}

func phoneWebP(prefix string) []byte {
	return append(webpWith(
		riffChunk("VP8X", "\x0c\x00\x00\x00\x59\x00\x00\x3b\x00\x00"),
		riffChunk("VP8 ", "pixels!"),
		riffChunk("EXIF", prefix+string(phoneExif(binary.LittleEndian, 8))),
		riffChunk("XMP ", "<x exif:GPSLatitude='"+secret+"'/>"+strings.Repeat(" ", 33)),
		riffChunk("C2PA", secret),
	), secret...)
}

func TestWebP(t *testing.T) {
	for _, prefix := range []string{"", exifPrefix} {
		dirty := phoneWebP(prefix)
		cut, _ := cleanBoth(t, dirty, "webp")
		if len(cut) != len(dirty)-len(secret) {
			t.Errorf("mudou de tamanho: %d de %d", len(cut), len(dirty))
		}
		if !bytes.Contains(cut, []byte("XMP \x40\x00\x00\x00"+blankXMP+"  ")) {
			t.Error("o XMP precisa continuar sendo um XML")
		}
		if !bytes.Contains(cut, riffChunk("VP8 ", "pixels!")) {
			t.Error("mexeu nos pixels")
		}
		_, exif, _ := bytes.Cut(cut, []byte("EXIF"))
		if got := Orientation(exif[4+len(prefix):]); got != 8 || !bytes.HasPrefix(exif[4:], []byte(prefix)) {
			t.Errorf("a rotação 8 virou %d", got)
		}
	}
}

func TestWebPQuebrado(t *testing.T) {
	data := phoneWebP("")
	for cut := 12; cut < len(data); cut += 5 {
		if out, _ := clean(t, data[:cut], CutTail); bytes.Contains(out, []byte(secret)) {
			t.Fatalf("cortado em %d: sobrou metadado", cut)
		}
	}
	empty := []byte("RIFF\x04\x00\x00\x00WEBP" + secret)
	if out, _ := clean(t, empty, CutTail); !bytes.Equal(out, empty) {
		t.Error("sem blocos não há o que cortar")
	}
}
