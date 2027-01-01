package scrub

import (
	"bytes"
	"encoding/binary"
	"testing"
	"time"
)

// samples é um arquivo sujo de cada formato.
func samples(t testing.TB) map[string][]byte {
	return map[string][]byte{
		"jpeg": phoneJPEG(t, 6),
		"png":  phonePNG(t),
		"webp": phoneWebP(""),
		"mp4":  []byte(atom("ftyp", "isom", version) + atom("mdat", sound) + phoneMovie() + "\x77\x66\x55\x44\x01\x02" + secret),
		"heic": phoneHEIC(0, version),
		"tiff": scanTIFF(binary.LittleEndian),
	}
}

// fuzzClean: bytes hostis nunca derrubam, nunca prendem, nunca aumentam o arquivo, e olhar sem
// limpar acha o mesmo que limpar.
func fuzzClean(f *testing.F, format string) {
	sample := samples(f)[format]
	f.Add(sample)
	f.Add(sample[:len(sample)/2])
	f.Add(sample[:min(len(sample), 40)])
	f.Fuzz(func(t *testing.T, data []byte) {
		started := time.Now()
		size := int64(len(data))
		for _, tail := range []Tail{CutTail, ZeroTail} {
			file := &memFile{data: bytes.Clone(data)}
			found, err := Clean(file, size, tail)
			if err != nil {
				t.Fatalf("arquivo quebrado não é erro: %v", err)
			}
			if found.Size < 0 || found.Size > size || tail == ZeroTail && found.Size != size {
				t.Fatalf("tamanho %d de %d", found.Size, size)
			}
			if !found.Metadata && !bytes.Equal(file.data, data) {
				t.Fatal("mudou sem dizer")
			}
		}
		if _, err := Inspect(bytes.NewReader(data), size); err != nil {
			t.Fatal(err)
		}
		if spent := time.Since(started); spent > 5*time.Second {
			t.Fatalf("demorou %s em %d bytes", spent, size)
		}
	})
}

func FuzzJPEG(f *testing.F) { fuzzClean(f, "jpeg") }
func FuzzPNG(f *testing.F)  { fuzzClean(f, "png") }
func FuzzWebP(f *testing.F) { fuzzClean(f, "webp") }
func FuzzMP4(f *testing.F)  { fuzzClean(f, "mp4") }
func FuzzHEIC(f *testing.F) { fuzzClean(f, "heic") }
func FuzzTIFF(f *testing.F) { fuzzClean(f, "tiff") }
