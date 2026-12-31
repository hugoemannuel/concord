package media

import (
	"bytes"
	"encoding/binary"
	"errors"
	"io"
	"os"
	"path/filepath"
)

// ErrBadJPEG: os segmentos do arquivo não formam um JPEG.
var ErrBadJPEG = errors.New("invalid jpeg")

// Marcadores do JPEG (o byte depois do 0xFF).
const (
	jpegStart = 0xd8
	jpegEnd   = 0xd9
	jpegScan  = 0xda
	jpegApp0  = 0xe0
	jpegExif  = 0xe1
	jpegICC   = 0xe2
	jpegAdobe = 0xee
	jpegApp15 = 0xef
	jpegNote  = 0xfe
)

// CleanJPEG tira do JPEG guardado o que a câmera anotou (lugar da foto, aparelho, data) e
// devolve o tamanho novo. A rotação fica. O arquivo inteiro passa pela memória: é para
// imagem de limite pequeno (figurinha), não para anexo.
func (s *Store) CleanJPEG(id string) (int64, error) {
	f, err := s.Open(id)
	if err != nil {
		return 0, err
	}
	data, err := io.ReadAll(f)
	f.Close()
	if err != nil {
		return 0, err
	}
	clean, err := stripJPEG(data)
	if err != nil {
		return 0, err
	}
	tmp := filepath.Join(s.dir, tempPrefix+id)
	if err := os.WriteFile(tmp, clean, 0o640); err != nil {
		os.Remove(tmp)
		return 0, err
	}
	return int64(len(clean)), os.Rename(tmp, filepath.Join(s.dir, id))
}

// stripJPEG copia só os segmentos que desenham a imagem, sem reabrir os pixels. O que vem
// depois do fim (miniaturas e fotos extras do celular, com o EXIF delas) também sai.
func stripJPEG(data []byte) ([]byte, error) {
	if len(data) < 2 || data[0] != 0xff || data[1] != jpegStart {
		return nil, ErrBadJPEG
	}
	out := append(make([]byte, 0, len(data)), 0xff, jpegStart)
	if turn := exifOrientation(data[:min(len(data), exifHead)]); turn > 1 {
		out = append(out, orientationSegment(turn)...)
	}
	scanned := false
	for rest := data[2:]; ; {
		for bytes.HasPrefix(rest, []byte{0xff, 0xff}) {
			rest = rest[1:] // enchimento antes do marcador
		}
		segment, marker, err := nextSegment(rest)
		if err != nil {
			return nil, err
		}
		if marker == jpegEnd {
			if !scanned {
				return nil, ErrBadJPEG
			}
			return append(out, 0xff, jpegEnd), nil
		}
		scanned = scanned || marker == jpegScan
		if drawsImage(marker, segment) {
			out = append(out, segment...)
		}
		rest = rest[len(segment):]
	}
}

// nextSegment devolve o primeiro segmento de rest; o do scan leva junto os pixels
// comprimidos. Depois dos pixels, arquivo cortado conta como fim (o navegador também mostra).
func nextSegment(rest []byte) ([]byte, byte, error) {
	if len(rest) == 0 {
		return nil, jpegEnd, nil
	}
	if len(rest) < 2 || rest[0] != 0xff {
		return nil, 0, ErrBadJPEG
	}
	marker := rest[1]
	if marker == jpegEnd {
		return rest[:2], marker, nil
	}
	if len(rest) < 4 {
		return nil, 0, ErrBadJPEG
	}
	size := 2 + int(binary.BigEndian.Uint16(rest[2:]))
	if size < 4 || size > len(rest) {
		return nil, 0, ErrBadJPEG
	}
	if marker == jpegScan {
		size += pixelsLen(rest[size:])
	}
	return rest[:size], marker, nil
}

// pixelsLen: até onde vão os pixels comprimidos. Dentro deles, 0xFF seguido de 0, de outro
// 0xFF ou de um marcador de reinício (D0 a D7) ainda é imagem.
func pixelsLen(data []byte) int {
	for i := 0; i+1 < len(data); i++ {
		next := data[i+1]
		if data[i] == 0xff && next != 0 && next != 0xff && (next < 0xd0 || next > 0xd7) {
			return i
		}
	}
	return len(data)
}

// drawsImage: o segmento muda como a imagem aparece? Dos de aplicativo (APP0 a APP15), só o
// JFIF, o perfil de cor e o da Adobe (que diz o espaço de cor).
func drawsImage(marker byte, segment []byte) bool {
	switch {
	case marker == jpegNote:
		return false
	case marker == jpegApp0, marker == jpegAdobe:
		return true
	case marker == jpegICC:
		return bytes.HasPrefix(segment[4:], []byte("ICC_PROFILE\x00"))
	}
	return marker < jpegExif || marker > jpegApp15
}

// orientationSegment é um EXIF só com a rotação.
func orientationSegment(turn int) []byte {
	tiff := []byte("Exif\x00\x00MM\x00*\x00\x00\x00\x08\x00\x01")
	tiff = binary.BigEndian.AppendUint16(tiff, orientationTag)
	tiff = append(tiff, 0, 3, 0, 0, 0, 1, 0, byte(turn), 0, 0, 0, 0, 0, 0)
	return append(binary.BigEndian.AppendUint16([]byte{0xff, jpegExif}, uint16(len(tiff)+2)), tiff...)
}
