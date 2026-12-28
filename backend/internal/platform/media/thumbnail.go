package media

import (
	"bytes"
	"errors"
	"image"
	_ "image/gif" // registra o formato no image.Decode
	"image/jpeg"
	"image/png"
	"io"

	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp" // idem
)

// ErrNoThumbnail: não dá ou não compensa ter versão pequena (já é pequena, comprida
// demais, pesada demais para abrir ou formato que não abre). Quem chama usa a original.
var ErrNoThumbnail = errors.New("no thumbnail for this image")

const (
	// maxThumbPixels limita a memória de abrir uma imagem (40 MP ≈ 160 MB no pior caso).
	maxThumbPixels = 40_000_000
	// maxThumbRatio: uma tira muito comprida quase não encolheria.
	maxThumbRatio = 4
	thumbQuality  = 85
)

// Thumbnail devolve a imagem com o lado menor em side px (JPEG, ou PNG se tem
// transparência), já na rotação certa. De um GIF sai o primeiro quadro.
func Thumbnail(r io.ReadSeeker, side int) ([]byte, error) {
	config, format, err := image.DecodeConfig(r)
	if err != nil || !worthShrinking(config.Width, config.Height, side) {
		return nil, ErrNoThumbnail
	}
	turn := 1
	if format == "jpeg" {
		if turn, err = readOrientation(r); err != nil {
			return nil, err
		}
	}
	if _, err := r.Seek(0, io.SeekStart); err != nil {
		return nil, err
	}
	source, _, err := image.Decode(r)
	if err != nil {
		return nil, ErrNoThumbnail
	}
	return encodeThumb(orient(shrink(source, side), turn))
}

func worthShrinking(width, height, side int) bool {
	short, long := min(width, height), max(width, height)
	return short > side && long <= short*maxThumbRatio && width*height <= maxThumbPixels
}

// shrink reduz em dois passos: até 8× o tamanho final pulando pontos (barato mesmo numa foto de
// 15 MP), e daí com a média dos vizinhos, que é o que deixa a imagem lisa.
func shrink(source image.Image, side int) *image.RGBA {
	if size := source.Bounds().Size(); min(size.X, size.Y) > side*2*roughFactor {
		source = scale(draw.NearestNeighbor, source, side*roughFactor)
	}
	return scale(draw.CatmullRom, source, side)
}

// roughFactor: cada ponto final ainda é a média de pelo menos 8×8 pontos.
const roughFactor = 8

func scale(with draw.Scaler, source image.Image, side int) *image.RGBA {
	size := source.Bounds().Size()
	short := min(size.X, size.Y)
	small := image.NewRGBA(image.Rect(0, 0, size.X*side/short, size.Y*side/short))
	with.Scale(small, small.Bounds(), source, source.Bounds(), draw.Src, nil)
	return small
}

func encodeThumb(small *image.RGBA) ([]byte, error) {
	var out bytes.Buffer
	var err error
	if small.Opaque() {
		err = jpeg.Encode(&out, small, &jpeg.Options{Quality: thumbQuality})
	} else {
		err = png.Encode(&out, small)
	}
	return out.Bytes(), err
}
