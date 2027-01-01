package scrub

import (
	"bytes"
	"encoding/binary"
	"image/jpeg"
	"testing"
)

func jpegSegment(kind byte, body string) []byte {
	return append(binary.BigEndian.AppendUint16([]byte{0xff, kind}, uint16(len(body)+2)), body...)
}

func plainJPEG(t testing.TB) []byte {
	t.Helper()
	var out bytes.Buffer
	if err := jpeg.Encode(&out, picture(), &jpeg.Options{Quality: 95}); err != nil {
		t.Fatal(err)
	}
	return out.Bytes()
}

// phoneJPEG: a foto com tudo o que o celular acrescenta, antes, depois e entre os blocos.
func phoneJPEG(t testing.TB, turn uint16) []byte {
	t.Helper()
	extra := bytes.Join([][]byte{
		{0xff, 0xd8},
		jpegSegment(jpegApp0, "JFIF\x00\x01\x02\x00\x00\x48\x00\x48\x00\x00"),
		jpegSegment(jpegExif, exifPrefix+string(phoneExif(binary.LittleEndian, turn))),
		jpegSegment(jpegExif, "http://ns.adobe.com/xap/1.0/\x00"+secret),
		jpegSegment(jpegICC, "MPF\x00"+secret),
		jpegSegment(jpegICC, "ICC_PROFILE\x00\x01\x01cores"),
		jpegSegment(0xed, "Photoshop 3.0\x00"+secret),
		jpegSegment(jpegApp0, "AVI1"+secret),
		jpegSegment(jpegNote, secret),
		jpegSegment(jpegNote, ""),
		[]byte(secret), {0xff, 0xff},
	}, nil)
	out := append(extra, plainJPEG(t)[2:]...)
	return append(out, "\xff\xd8\xff\xe1"+secret...)
}

func TestJPEG(t *testing.T) {
	for _, turn := range []uint16{1, 3, 6, 8} {
		dirty := phoneJPEG(t, turn)
		cut, _ := cleanBoth(t, dirty, "jpeg")
		samePixels(t, jpeg.Decode, dirty, cut)
		if !bytes.HasSuffix(cut, []byte{0xff, jpegEnd}) {
			t.Error("não cortou o que vem depois da imagem")
		}
		for _, kept := range []string{"JFIF\x00", "ICC_PROFILE\x00\x01\x01cores"} {
			if !bytes.Contains(cut, []byte(kept)) {
				t.Errorf("perdeu %q", kept)
			}
		}
		_, tiff, _ := bytes.Cut(cut, []byte(exifPrefix))
		if got := Orientation(tiff); got != int(turn) {
			t.Errorf("a rotação %d virou %d", turn, got)
		}
	}
}

func TestJPEGSemMetadadoNaoMuda(t *testing.T) {
	photo := plainJPEG(t)
	adobe := append(append([]byte{0xff, 0xd8}, jpegSegment(jpegAdobe, "Adobe\x00\x64\x00\x00\x00\x00\x01")...), photo[2:]...)
	for _, data := range [][]byte{photo, adobe} {
		if out, found := clean(t, data, CutTail); found.Metadata || !bytes.Equal(out, data) {
			t.Errorf("mexeu numa foto limpa: %+v", found)
		}
	}
}

// Foto com reinícios (RST) e várias passadas: os pixels vão até o fim de verdade.
func TestJPEGComVariasPassadas(t *testing.T) {
	scan := "\x01\x02\xff\x00\x03\xff\xd0\x04\xff\xff\xd1\x05"
	data := bytes.Join([][]byte{
		{0xff, 0xd8}, jpegSegment(jpegScan, "a"), []byte(scan), jpegSegment(0xc4, "tabela"),
		jpegSegment(jpegNote, secret+"GPSLatitude"), jpegSegment(jpegScan, "b"), []byte(scan), {0xff, jpegEnd}, []byte(secret),
	}, nil)
	cut, _ := cleanBoth(t, data, "jpeg")
	if bytes.Count(cut, []byte(scan)) != 2 || !bytes.Contains(cut, []byte("tabela")) {
		t.Errorf("mexeu nos pixels: %q", cut)
	}
}

// Arquivo quebrado nunca é recusado, e o que dá para reconhecer sai.
func TestJPEGQuebrado(t *testing.T) {
	photo := phoneJPEG(t, 6)
	for cut := 3; cut < len(photo); cut += 7 {
		out, _ := clean(t, photo[:cut], CutTail)
		if cut > 400 && bytes.Contains(out, []byte(secret)) {
			t.Fatalf("cortado em %d: sobrou metadado", cut)
		}
	}
	for name, data := range map[string]string{
		"EXIF maior que o arquivo": "\xff\xd8\xff\xe1\xff\xff" + exifPrefix + secret,
		"tamanho impossível":       "\xff\xd8\xff\xe1\x00\x01" + secret + "\xff\xfe\x00\x09" + secret,
		"fim antes da imagem":      "\xff\xd8\xff\xd9\xff\xe1\x00\x09" + secret,
	} {
		if out, _ := clean(t, []byte(data), CutTail); bytes.Contains(out, []byte(secret)) {
			t.Errorf("%s: sobrou %q", name, out)
		}
	}
}
