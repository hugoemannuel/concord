package media

import (
	"bytes"
	"encoding/binary"
	"errors"
	"image"
	"image/jpeg"
	"io"
	"testing"

	"github.com/google/uuid"
)

func jpegSegment(marker byte, body string) []byte {
	return append(binary.BigEndian.AppendUint16([]byte{0xff, marker}, uint16(len(body)+2)), body...)
}

// phoneJPEG: a foto com o que o celular acrescenta, antes e depois da imagem.
func phoneJPEG(t *testing.T, orientation uint16) []byte {
	t.Helper()
	photo := asJPEG(t, image.NewRGBA(image.Rect(0, 0, 40, 20)), orientation)
	extra := bytes.Join([][]byte{
		jpegSegment(jpegExif, "http://ns.adobe.com/xap/1.0/\x00SEGREDO"),
		jpegSegment(jpegICC, "MPF\x00SEGREDO"),
		jpegSegment(jpegICC, "ICC_PROFILE\x00\x01\x01cores"),
		jpegSegment(0xed, "Photoshop 3.0\x00SEGREDO"),
		jpegSegment(jpegNote, "SEGREDO"),
		{0xff, 0xff},
	}, nil)
	out := append(append([]byte{0xff, jpegStart}, extra...), photo[2:]...)
	return append(out, "\xff\xd8\xff\xe1SEGREDO"...)
}

func TestStripJPEGKeepsOnlyTheImage(t *testing.T) {
	for _, turn := range []uint16{0, 1, 3, 6, 8} {
		dirty := phoneJPEG(t, turn)
		clean, err := stripJPEG(dirty)
		if err != nil {
			t.Fatalf("rotação %d: %v", turn, err)
		}
		if bytes.Contains(clean, []byte("SEGREDO")) {
			t.Errorf("rotação %d: sobrou anotação da câmera", turn)
		}
		if !bytes.Contains(clean, []byte("ICC_PROFILE\x00\x01\x01cores")) {
			t.Errorf("rotação %d: perdeu o perfil de cor", turn)
		}
		if got := exifOrientation(clean); got != max(1, int(turn)) {
			t.Errorf("rotação %d virou %d", turn, got)
		}
		before, _ := jpeg.Decode(bytes.NewReader(dirty))
		after, err := jpeg.Decode(bytes.NewReader(clean))
		if err != nil {
			t.Fatalf("rotação %d: não abre mais: %v", turn, err)
		}
		if !bytes.Equal(before.(*image.YCbCr).Y, after.(*image.YCbCr).Y) {
			t.Errorf("rotação %d: mudou os pixels", turn)
		}
	}
}

func TestStripJPEGRefusesBrokenFiles(t *testing.T) {
	photo := asJPEG(t, image.NewRGBA(image.Rect(0, 0, 8, 8)), 0)
	for name, data := range map[string][]byte{
		"vazio":              nil,
		"só o começo":        photo[:2],
		"sem imagem":         {0xff, jpegStart, 0xff, jpegEnd},
		"segmento cortado":   photo[:10],
		"marcador cortado":   photo[:3],
		"tamanho cortado":    photo[:5],
		"tamanho impossível": {0xff, jpegStart, 0xff, jpegApp0, 0, 1},
		"lixo no meio":       {0xff, jpegStart, 'o', 'i'},
	} {
		if _, err := stripJPEG(data); !errors.Is(err, ErrBadJPEG) {
			t.Errorf("%s: %v, esperado ErrBadJPEG", name, err)
		}
	}
}

func TestCleanJPEGRewritesTheFile(t *testing.T) {
	store, err := NewStore(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	id := uuid.NewString()
	if _, _, err := store.Save(id, bytes.NewReader(phoneJPEG(t, 6)), 1<<20); err != nil {
		t.Fatal(err)
	}
	size, err := store.CleanJPEG(id)
	if err != nil {
		t.Fatal(err)
	}
	f, err := store.Open(id)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	saved, _ := io.ReadAll(f)
	if int64(len(saved)) != size || bytes.Contains(saved, []byte("SEGREDO")) {
		t.Fatalf("arquivo guardado: %d bytes (disse %d)", len(saved), size)
	}
	if _, err := store.CleanJPEG(uuid.NewString()); err == nil {
		t.Fatal("arquivo que não existe passou")
	}
}
