package media

import (
	"bytes"
	"image"
	"image/jpeg"
	"io"
	"os"
	"strings"
	"testing"

	"github.com/google/uuid"
)

// phoneJPEG: a foto com o lugar anotado antes e depois da imagem.
func phoneJPEG(t *testing.T, orientation uint16) []byte {
	t.Helper()
	photo := asJPEG(t, halves(40, 20), orientation)
	xmp := "http://ns.adobe.com/xap/1.0/\x00<x exif:GPSLatitude=\"23,33S\"/>"
	out := append([]byte("\xff\xd8\xff\xe1\x00"), byte(len(xmp)+2))
	out = append(append(out, xmp...), photo[2:]...)
	return append(out, "\xff\xd8\xff\xe1 outra foto, GPSLatitude"...)
}

func saved(t *testing.T, s *Store, id string) []byte {
	t.Helper()
	f, err := s.Open(id)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	data, err := io.ReadAll(f)
	if err != nil {
		t.Fatal(err)
	}
	return data
}

func TestSaveTiraOLugarDaFoto(t *testing.T) {
	s, _ := NewStore(t.TempDir())
	id, photo := uuid.NewString(), phoneJPEG(t, 6)
	size, head, err := s.Save(id, bytes.NewReader(photo), int64(len(photo)))
	if err != nil {
		t.Fatal(err)
	}
	clean := saved(t, s, id)
	if size != int64(len(clean)) || size >= int64(len(photo)) {
		t.Errorf("disse %d bytes, guardou %d de %d", size, len(clean), len(photo))
	}
	if bytes.Contains(clean, []byte("GPSLatitude")) {
		t.Error("a foto foi guardada com o lugar")
	}
	if kind, contentType, _ := Sniff(head, ""); kind != KindImage || contentType != "image/jpeg" {
		t.Errorf("deixou de ser foto: %s %s", kind, contentType)
	}
	if got := exifOrientation(clean); got != 6 {
		t.Errorf("a rotação 6 virou %d", got)
	}
	before, _ := jpeg.Decode(bytes.NewReader(photo))
	after, err := jpeg.Decode(bytes.NewReader(clean))
	if err != nil || !bytes.Equal(before.(*image.YCbCr).Y, after.(*image.YCbCr).Y) {
		t.Errorf("mudou os pixels (%v)", err)
	}
}

// O nome e o tipo declarado nem chegam ao Store; o que ele não conhece fica como veio.
func TestSaveNaoMexeNoQueNaoConhece(t *testing.T) {
	s, _ := NewStore(t.TempDir())
	for _, text := range []string{"", "oi", "get free stuff: GPSLatitude", strings.Repeat("GPSLatitude ", 9000), "%PDF-1.7 GPSLatitude"} {
		id := uuid.NewString()
		if size, _, err := s.Save(id, strings.NewReader(text), 1<<20); err != nil || size != int64(len(text)) {
			t.Fatalf("%.20q: %d bytes, %v", text, size, err)
		}
		if got := saved(t, s, id); string(got) != text {
			t.Errorf("%.20q mudou", text)
		}
	}
}

// Num disco sem hard link a cópia é de verdade, e o tamanho dela já está no banco.
func TestSaveKeepingSizeZeraASobra(t *testing.T) {
	s, _ := NewStore(t.TempDir())
	id, photo := uuid.NewString(), phoneJPEG(t, 0)
	size, _, err := s.save(id, bytes.NewReader(photo), 1<<20, true)
	if err != nil || size != int64(len(photo)) {
		t.Fatalf("%d bytes de %d, %v", size, len(photo), err)
	}
	if clean := saved(t, s, id); bytes.Contains(clean, []byte("GPSLatitude")) {
		t.Error("sobrou o lugar")
	}
}

// Disco que falha no meio da limpeza: o envio falha e não sobra arquivo.
func TestCleanTempDevolveOErroDoDisco(t *testing.T) {
	path := t.TempDir() + "/foto"
	photo := phoneJPEG(t, 0)
	if err := os.WriteFile(path, photo, 0o600); err != nil {
		t.Fatal(err)
	}
	f, err := os.Open(path) // só leitura: não deixa gravar
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	if _, err := cleanTemp(f, int64(len(photo)), false); err == nil {
		t.Error("não avisou que não conseguiu limpar")
	}
}
