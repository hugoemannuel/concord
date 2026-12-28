package media

import (
	"bytes"
	"encoding/binary"
	"errors"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"testing"
)

var (
	red  = color.RGBA{200, 0, 0, 255}
	blue = color.RGBA{0, 0, 200, 255}
)

// halves: metade de cima vermelha, a de baixo azul.
func halves(width, height int) *image.RGBA {
	img := image.NewRGBA(image.Rect(0, 0, width, height))
	for y := range height {
		for x := range width {
			if y < height/2 {
				img.SetRGBA(x, y, red)
			} else {
				img.SetRGBA(x, y, blue)
			}
		}
	}
	return img
}

func asJPEG(t *testing.T, img image.Image, orientation uint16) []byte {
	t.Helper()
	var out bytes.Buffer
	if err := jpeg.Encode(&out, img, nil); err != nil {
		t.Fatal(err)
	}
	if orientation == 0 {
		return out.Bytes()
	}
	tiff := []byte("Exif\x00\x00II*\x00\x08\x00\x00\x00\x01\x00")
	tiff = binary.LittleEndian.AppendUint16(tiff, orientationTag)
	tiff = append(tiff, 3, 0, 1, 0, 0, 0)
	tiff = binary.LittleEndian.AppendUint16(tiff, orientation)
	tiff = append(tiff, 0, 0, 0, 0, 0, 0)
	segment := binary.BigEndian.AppendUint16([]byte{0xff, 0xe1}, uint16(len(tiff)+2))
	return append(append(append([]byte{0xff, 0xd8}, segment...), tiff...), out.Bytes()[2:]...)
}

func asPNG(t *testing.T, img image.Image) []byte {
	t.Helper()
	var out bytes.Buffer
	if err := png.Encode(&out, img); err != nil {
		t.Fatal(err)
	}
	return out.Bytes()
}

func thumb(t *testing.T, data []byte) (image.Image, string) {
	t.Helper()
	small, err := Thumbnail(bytes.NewReader(data), 96)
	if err != nil {
		t.Fatalf("Thumbnail: %v", err)
	}
	img, format, err := image.Decode(bytes.NewReader(small))
	if err != nil {
		t.Fatalf("a versão pequena não abre: %v", err)
	}
	return img, format
}

func TestThumbnailShrinksKeepingProportion(t *testing.T) {
	data := asJPEG(t, halves(1200, 800), 0)
	img, format := thumb(t, data)
	if size := img.Bounds().Size(); size != image.Pt(144, 96) || format != "jpeg" {
		t.Fatalf("saiu %v em %s, esperado 144x96 em jpeg", size, format)
	}
	if small, _ := Thumbnail(bytes.NewReader(data), 96); len(small) >= len(data) {
		t.Errorf("não diminuiu: %d -> %d bytes", len(data), len(small))
	}
}

func TestThumbnailKeepsTransparency(t *testing.T) {
	img, format := thumb(t, asPNG(t, image.NewRGBA(image.Rect(0, 0, 300, 300))))
	if _, _, _, alpha := img.At(10, 10).RGBA(); format != "png" || alpha != 0 {
		t.Fatalf("perdeu a transparência: %s, alfa %d", format, alpha)
	}
}

func TestThumbnailTurnsPhoneCameraPhotos(t *testing.T) {
	isRed := func(c color.Color) bool { r, _, b, _ := c.RGBA(); return r > b }
	// Onde fica a metade vermelha (de cima no arquivo) depois de girar.
	cases := map[uint16]func(size image.Point) image.Point{
		1: func(s image.Point) image.Point { return image.Pt(s.X/2, 5) },
		3: func(s image.Point) image.Point { return image.Pt(s.X/2, s.Y-5) },
		6: func(s image.Point) image.Point { return image.Pt(s.X-5, s.Y/2) },
		8: func(s image.Point) image.Point { return image.Pt(5, s.Y/2) },
	}
	for orientation, where := range cases {
		img, _ := thumb(t, asJPEG(t, halves(600, 400), orientation))
		size := img.Bounds().Size()
		if tall := size.Y > size.X; tall != (orientation >= 5) {
			t.Errorf("rotação %d: tamanho %v", orientation, size)
		}
		if !isRed(img.At(where(size).X, where(size).Y)) {
			t.Errorf("rotação %d: a parte de cima foi parar no lugar errado", orientation)
		}
	}
}

func TestOrientMirrors(t *testing.T) {
	source := image.NewRGBA(image.Rect(0, 0, 3, 2))
	source.SetRGBA(0, 0, red)
	want := map[int]image.Point{1: {0, 0}, 2: {2, 0}, 3: {2, 1}, 4: {0, 1}, 5: {0, 0}, 6: {1, 0}, 7: {1, 2}, 8: {0, 2}}
	for turn, at := range want {
		if got := orient(source, turn).RGBAAt(at.X, at.Y); got != red {
			t.Errorf("rotação %d: o canto não está em %v", turn, at)
		}
	}
}

func TestThumbnailRefusesWhatIsNotWorthIt(t *testing.T) {
	cases := map[string][]byte{
		"já é pequena":      asPNG(t, halves(96, 96)),
		"comprida demais":   asPNG(t, halves(1000, 100)),
		"não é imagem":      []byte("isto não é uma imagem"),
		"cortada pelo meio": asJPEG(t, halves(600, 400), 0)[:900],
	}
	for name, data := range cases {
		if _, err := Thumbnail(bytes.NewReader(data), 96); !errors.Is(err, ErrNoThumbnail) {
			t.Errorf("%s: err = %v, esperado ErrNoThumbnail", name, err)
		}
	}
	if worthShrinking(8000, 8000, 96) {
		t.Error("64 MP gastaria memória demais para abrir")
	}
}

func TestExifOrientationIgnoresBrokenNotes(t *testing.T) {
	for name, head := range map[string]string{
		"sem anotação": "\xff\xd8\xff\xe0JFIF",
		"cortada":      "Exif\x00\x00II",
		"fora do fim":  "Exif\x00\x00II*\x00\xff\xff\xff\x7f\x01\x00",
		"sem entradas": "Exif\x00\x00MM\x00*\x00\x00\x00\x08\x00\x05",
	} {
		if got := exifOrientation([]byte(head)); got != 1 {
			t.Errorf("%s: %d, esperado 1", name, got)
		}
	}
}
