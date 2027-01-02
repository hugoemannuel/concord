package scrub

import (
	"bytes"
	"encoding/binary"
	"errors"
	"image"
	"image/color"
	"io"
	"strings"
	"testing"
)

// secret é o que não pode sobrar em nenhum arquivo limpo.
const secret = "SEGREDO"

// memFile é um arquivo na memória.
type memFile struct{ data []byte }

func (f *memFile) ReadAt(p []byte, off int64) (int, error) {
	n := copy(p, f.data[min(off, int64(len(f.data))):])
	if n < len(p) {
		return n, io.EOF
	}
	return n, nil
}

func (f *memFile) WriteAt(p []byte, off int64) (int, error) {
	if off+int64(len(p)) > int64(len(f.data)) {
		return 0, errors.New("gravou depois do fim")
	}
	return copy(f.data[off:], p), nil
}

// clean limpa uma cópia de data, confere o que vale para todo formato e devolve o resultado.
func clean(t testing.TB, data []byte, tail Tail) ([]byte, Report) {
	t.Helper()
	looked, err := Inspect(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		t.Fatalf("Inspect: %v", err)
	}
	f := &memFile{data: bytes.Clone(data)}
	found, err := Clean(f, int64(len(data)), tail)
	if err != nil {
		t.Fatalf("Clean: %v", err)
	}
	if looked.Metadata != found.Metadata || tail == ZeroTail && looked != found {
		t.Errorf("o Inspect disse %+v e o Clean fez %+v", looked, found)
	}
	out := f.data[:found.Size]
	if again, err := Inspect(bytes.NewReader(out), found.Size); err != nil || again.Metadata || again.Location {
		t.Errorf("limpar de novo ainda acha: %+v, %v", again, err)
	}
	return out, found
}

// cleanBoth limpa nos dois modos e confere que o segredo saiu e que o lugar foi reconhecido.
func cleanBoth(t *testing.T, data []byte, format string) (cut, zeroed []byte) {
	t.Helper()
	cut, found := clean(t, data, CutTail)
	zeroed, kept := clean(t, data, ZeroTail)
	if found.Format != format || !found.Metadata || !kept.Location || kept.Size != int64(len(data)) {
		t.Errorf("relatórios: %+v e %+v", found, kept)
	}
	if bytes.Contains(cut, []byte(secret)) || bytes.Contains(zeroed, []byte(secret)) {
		t.Error("sobrou metadado")
	}
	if !bytes.HasPrefix(zeroed, cut) || len(bytes.Trim(zeroed[len(cut):], "\x00")) > 0 {
		t.Error("os dois modos só podem diferir na sobra do fim, que vira zeros")
	}
	return cut, zeroed
}

func picture() *image.RGBA {
	img := image.NewRGBA(image.Rect(0, 0, 90, 60))
	for i := range img.Pix {
		img.Pix[i] = byte(i * i >> 3)
	}
	for y := range 60 {
		img.SetRGBA(0, y, color.RGBA{200, 10, 10, 255})
	}
	return img
}

// samePixels: as duas imagens abrem e são iguais, ponto a ponto.
func samePixels(t *testing.T, decode func(io.Reader) (image.Image, error), before, after []byte) {
	t.Helper()
	a, err := decode(bytes.NewReader(before))
	if err != nil {
		t.Fatalf("a original não abre: %v", err)
	}
	b, err := decode(bytes.NewReader(after))
	if err != nil {
		t.Fatalf("a limpa não abre: %v", err)
	}
	if a.Bounds() != b.Bounds() {
		t.Fatalf("mudou de tamanho: %v e %v", a.Bounds(), b.Bounds())
	}
	for y := range a.Bounds().Dy() {
		for x := range a.Bounds().Dx() {
			if a.At(x, y) != b.At(x, y) {
				t.Fatalf("mudou o ponto %d,%d", x, y)
			}
		}
	}
}

// phoneExif é o EXIF de um celular: rotação, aparelho e um diretório de GPS com latitude.
func phoneExif(order binary.AppendByteOrder, turn uint16) []byte {
	entry := func(out []byte, tag, kind uint16, count, value uint32) []byte {
		out = order.AppendUint16(order.AppendUint16(out, tag), kind)
		return order.AppendUint32(order.AppendUint32(out, count), value)
	}
	out := []byte("MM\x00*")
	if order.String() == "LittleEndian" {
		out = []byte("II*\x00")
	}
	out = order.AppendUint16(order.AppendUint32(out, 8), 3) // três linhas a partir de 8
	out = order.AppendUint16(order.AppendUint16(out, orientationTag), 3)
	out = order.AppendUint16(order.AppendUint16(order.AppendUint32(out, 1), turn), 0)
	out = entry(out, 0x010f, 2, uint32(len(secret)), 80) // fabricante
	out = entry(out, tiffGPS, 4, 1, 50)
	out = order.AppendUint32(out, 0)
	out = order.AppendUint16(out, 1)
	out = entry(out, 2, 5, 3, 87) // GPSLatitude: três frações
	out = order.AppendUint32(out, 0)
	out = append(out, make([]byte, 80-len(out))...)
	return append(append(out, secret...), strings.Repeat(secret, 4)[:24]...)
}

func TestOrientation(t *testing.T) {
	for _, order := range []binary.AppendByteOrder{binary.BigEndian, binary.LittleEndian} {
		for turn := 1; turn <= 8; turn++ {
			if got := Orientation(phoneExif(order, uint16(turn))); got != turn {
				t.Errorf("%v: rotação %d virou %d", order, turn, got)
			}
		}
	}
	for turn := 1; turn <= 8; turn++ {
		if got := blankExif(turn); Orientation(got) != turn || len(got) != blankExifSize {
			t.Errorf("EXIF só com a rotação %d: %q", turn, got)
		}
	}
	for name, broken := range map[string]string{"vazio": "", "curto": "MM\x00*", "aponta para fora": "MM\x00*\xff\xff\xff\xff", "sem linhas": "MM\x00*\x00\x00\x00\x08\x00\x05", "rotação 9": string(phoneExif(binary.BigEndian, 9))} {
		if got := Orientation([]byte(broken)); got != 1 {
			t.Errorf("%s: %d", name, got)
		}
	}
}

func TestFormatoDesconhecidoFicaComoVeio(t *testing.T) {
	for _, data := range []string{"", "oi", "GIF89a" + secret, "%PDF-1.7 GPSLatitude", "get free stuff: GPSLatitude", "RIFF\x04\x00\x00\x00WAVE" + secret} {
		out, found := clean(t, []byte(data), CutTail)
		if string(out) != data || found.Metadata || found.Format != "" {
			t.Errorf("%q: %+v", data, found)
		}
	}
}

// A marca do lugar caída na emenda de dois pedaços também conta.
func TestAchaOLugarNaEmendaDosPedacos(t *testing.T) {
	for _, mark := range locationMarks {
		if len(mark) > longestMark {
			t.Errorf("%q é maior que longestMark", mark)
		}
		text := append(bytes.Repeat([]byte("x"), stepSize-len("Comment\x00")-5), mark...)
		_, found := clean(t, pngWith(t, pngChunk("tEXt", append([]byte("Comment\x00"), text...))), CutTail)
		if !found.Location {
			t.Errorf("não achou %q", mark)
		}
	}
}

// brokenFile falha depois de alguns acessos, como um disco com defeito.
type brokenFile struct {
	memFile
	left int
}

var errDisk = errors.New("disco")

func (f *brokenFile) ReadAt(p []byte, off int64) (int, error) {
	if f.left--; f.left < 0 {
		return 0, errDisk
	}
	return f.memFile.ReadAt(p, off)
}

func (f *brokenFile) WriteAt(p []byte, off int64) (int, error) {
	if f.left--; f.left < 0 {
		return 0, errDisk
	}
	return f.memFile.WriteAt(p, off)
}

func TestErroDoDiscoAparece(t *testing.T) {
	for name, data := range samples(t) {
		for left := 0; ; left++ {
			f := &brokenFile{memFile: memFile{data: bytes.Clone(data)}, left: left}
			_, err := Clean(f, int64(len(data)), ZeroTail)
			if f.left >= 0 {
				if err != nil {
					t.Errorf("%s: %v", name, err)
				}
				break
			}
			if !errors.Is(err, errDisk) {
				t.Errorf("%s, falha no acesso %d: veio %v", name, left, err)
			}
			if left > 1000 {
				t.Fatalf("%s: acessos demais", name)
			}
		}
	}
}

// Limpeza interrompida (processo morto no meio): rodar de novo termina o serviço.
func TestLimpezaInterrompidaTerminaDepois(t *testing.T) {
	for name, data := range samples(t) {
		whole := &memFile{data: bytes.Clone(data)}
		if _, err := Clean(whole, int64(len(data)), ZeroTail); err != nil {
			t.Fatal(err)
		}
		for left := range 60 {
			f := &brokenFile{memFile: memFile{data: bytes.Clone(data)}, left: left}
			_, _ = Clean(f, int64(len(data)), ZeroTail)
			if _, err := Clean(&f.memFile, int64(len(data)), ZeroTail); err != nil {
				t.Fatal(err)
			}
			if !bytes.Equal(f.data, whole.data) {
				t.Errorf("%s: interrompida no acesso %d, ficou diferente", name, left)
				break
			}
		}
	}
}

// Um arquivo grande não pode ocupar memória: só a janela.
func TestMemoriaConstante(t *testing.T) {
	size := int64(100 << 20)
	allocated := testing.Benchmark(func(b *testing.B) {
		b.ReportAllocs()
		for range b.N {
			if _, err := Inspect(endlessJPEG{}, size); err != nil {
				b.Fatal(err)
			}
		}
	}).AllocedBytesPerOp()
	if allocated > 4*windowSize {
		t.Errorf("usou %d bytes para ler %d", allocated, size)
	}
}

// endlessJPEG: um começo de JPEG seguido só de pixels.
type endlessJPEG struct{}

func (endlessJPEG) ReadAt(p []byte, off int64) (int, error) {
	clear(p)
	if off < 8 {
		copy(p, "\xff\xd8\xff\xda\x00\x02\x00\x00"[off:])
	}
	return len(p), nil
}
