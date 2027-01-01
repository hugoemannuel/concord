package media

import (
	"bytes"
	"image"
	"io"

	"gin-quickstart/backend/internal/platform/media/scrub"
)

// A câmera do celular grava a foto deitada e anota no EXIF como girar. O navegador obedece
// a anotação; quem reescreve a imagem precisa girar os pixels.

const exifHead = 64 << 10 // a anotação fica no começo do arquivo

// readOrientation lê a rotação (1 a 8) do começo de um JPEG; sem anotação, 1.
func readOrientation(r io.ReadSeeker) (int, error) {
	if _, err := r.Seek(0, io.SeekStart); err != nil {
		return 0, err
	}
	head, err := io.ReadAll(io.LimitReader(r, exifHead))
	if err != nil {
		return 0, err
	}
	return exifOrientation(head), nil
}

func exifOrientation(head []byte) int {
	_, tiff, _ := bytes.Cut(head, []byte("Exif\x00\x00"))
	return scrub.Orientation(tiff)
}

// orient aplica a rotação do EXIF. De 5 a 8 a largura e a altura trocam.
func orient(source *image.RGBA, turn int) *image.RGBA {
	if turn <= 1 || turn > 8 {
		return source
	}
	width, height := source.Rect.Dx(), source.Rect.Dy()
	// De onde vem o ponto (x, y) da imagem pronta.
	from := map[int]func(x, y int) (int, int){
		2: func(x, y int) (int, int) { return width - 1 - x, y },
		3: func(x, y int) (int, int) { return width - 1 - x, height - 1 - y },
		4: func(x, y int) (int, int) { return x, height - 1 - y },
		5: func(x, y int) (int, int) { return y, x },
		6: func(x, y int) (int, int) { return y, height - 1 - x },
		7: func(x, y int) (int, int) { return width - 1 - y, height - 1 - x },
		8: func(x, y int) (int, int) { return width - 1 - y, x },
	}[turn]
	size := image.Rect(0, 0, width, height)
	if turn >= 5 {
		size = image.Rect(0, 0, height, width)
	}
	turned := image.NewRGBA(size)
	for y := range size.Dy() {
		for x := range size.Dx() {
			turned.SetRGBA(x, y, source.RGBAAt(from(x, y)))
		}
	}
	return turned
}
