package scrub

import (
	"bytes"
	"encoding/binary"
	"hash/crc32"
	"image/png"
	"testing"
)

func pngChunk(name string, body []byte) []byte {
	out := append(binary.BigEndian.AppendUint32(nil, uint32(len(body))), name...)
	out = append(out, body...)
	return binary.BigEndian.AppendUint32(out, crc32.ChecksumIEEE(out[4:]))
}

// pngWith é uma imagem com os blocos dados logo depois do cabeçalho.
func pngWith(t testing.TB, chunks ...[]byte) []byte {
	t.Helper()
	var out bytes.Buffer
	if err := png.Encode(&out, picture()); err != nil {
		t.Fatal(err)
	}
	const header = 8 + 25
	return bytes.Join([][]byte{out.Bytes()[:header], bytes.Join(chunks, nil), out.Bytes()[header:]}, nil)
}

func phonePNG(t testing.TB) []byte {
	t.Helper()
	return append(pngWith(t,
		pngChunk("gAMA", []byte{0, 0, 0xb1, 0x8f}),
		pngChunk("eXIf", phoneExif(binary.BigEndian, 6)),
		pngChunk("eXIf", []byte(secret)),
		pngChunk("tEXt", []byte("Comment\x00"+secret)),
		pngChunk("zTXt", []byte("Raw profile type exif\x00\x00"+secret)),
		pngChunk("iTXt", bytes.Repeat([]byte(secret), 3000)),
		pngChunk("caBX", []byte(secret)),
	), secret...)
}

// pngChunks lê os blocos e confere o CRC de cada um.
func pngChunks(t *testing.T, data []byte) map[string][]byte {
	t.Helper()
	found := map[string][]byte{}
	for data = data[8:]; len(data) > 0; {
		size := binary.BigEndian.Uint32(data)
		name, body := string(data[4:8]), data[8:8+size]
		if crc32.ChecksumIEEE(data[4:8+size]) != binary.BigEndian.Uint32(data[8+size:]) {
			t.Errorf("CRC errado no bloco %q", name)
		}
		found[name] = body
		data = data[12+size:]
	}
	return found
}

func TestPNG(t *testing.T) {
	dirty := phonePNG(t)
	cut, _ := cleanBoth(t, dirty, "png")
	samePixels(t, png.Decode, dirty, cut)
	chunks := pngChunks(t, cut)
	if got := Orientation(chunks["eXIf"]); got != 6 {
		t.Errorf("a rotação 6 virou %d", got)
	}
	if !bytes.Equal(chunks["gAMA"], []byte{0, 0, 0xb1, 0x8f}) {
		t.Error("mexeu na cor")
	}
	for name := range chunks {
		if name != "eXIf" && name != pngBlank && pngNotes[name] {
			t.Errorf("sobrou o bloco %q", name)
		}
	}
}

func TestPNGSemMetadadoNaoMuda(t *testing.T) {
	data := pngWith(t, pngChunk("tIME", make([]byte, 7)))
	if out, found := clean(t, data, CutTail); found.Metadata || !bytes.Equal(out, data) {
		t.Errorf("mexeu numa imagem limpa: %+v", found)
	}
}

func TestPNGCortado(t *testing.T) {
	data := phonePNG(t)
	for cut := 12; cut < len(data); cut += 101 {
		if out, _ := clean(t, data[:cut], CutTail); bytes.Contains(out, []byte(secret)) {
			t.Fatalf("cortado em %d: sobrou metadado", cut)
		}
	}
}
