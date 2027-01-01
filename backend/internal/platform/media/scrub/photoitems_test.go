package scrub

import (
	"bytes"
	"encoding/binary"
	"fmt"
	"strings"
	"testing"
)

const photoPixels = "pixels da foto"

func short(n int) string { return string(binary.BigEndian.AppendUint16(nil, uint16(n))) }

// phoneHEIC monta uma foto com EXIF, XMP e vídeo da foto em movimento. Na versão 1 da "iloc" o
// EXIF fica na "idat"; na 2, os números têm 32 bits.
func phoneHEIC(ilocVersion int, exifHead string) []byte {
	exif := exifHead + string(phoneExif(binary.BigEndian, 6))
	xmp := "<x exif:GPSLatitude='" + secret + "'/>"
	id := short
	infoVersion := "\x02\x00\x00\x00"
	if ilocVersion == 2 {
		id = func(n int) string { return number(uint32(n)) }
		infoVersion = "\x03\x00\x00\x00"
	}
	build := func(media int) string {
		item := func(n, method, at int, pieces ...int) string {
			out := id(n)
			if ilocVersion > 0 {
				out += short(method)
			}
			out += short(0) + short(len(pieces))
			for _, size := range pieces {
				if ilocVersion > 0 {
					out += number(7) // número do trecho, que não usamos
				}
				out += number(uint32(at)) + number(uint32(size))
				at += size
			}
			return out
		}
		sizes, count := "\x44\x00", short(4)
		if ilocVersion > 0 {
			sizes = "\x44\x04"
		}
		if ilocVersion == 2 {
			count = number(4)
		}
		exifAt, method := media+len(photoPixels), 0
		if ilocVersion == 1 {
			exifAt, method = 0, 1
		}
		xmpAt := media + len(photoPixels) + len(exif)
		entry := func(n int, kind, rest string) string {
			return atom("infe", infoVersion, id(n), short(0), kind, rest)
		}
		iloc := atom("iloc", string(rune(ilocVersion)), "\x00\x00\x00", sizes, count,
			item(1, 0, media, len(photoPixels)), item(2, method, exifAt, len(exif)),
			item(3, 0, xmpAt, 9, len(xmp)-9), item(4, 0, xmpAt+len(xmp), 3, len(secret)-3))
		return atom("ftyp", "heic", version, "mif1heic") +
			atom("meta", version, owner("pict"), atom("pitm", version, id(1)),
				atom("iinf", version, short(4), entry(1, "hvc1", "\x00"), entry(2, "Exif", "\x00"), entry(3, "mime", "\x00application/rdf+xml\x00"), entry(4, "Exif", "\x00")),
				iloc, atom("iprp", "irot"), atom("idat", exif))
	}
	media := len(build(0)) + 8
	return []byte(build(media) + atom("mdat", photoPixels, exif, xmp, secret) + atom("mpvd", phoneMovie()))
}

func TestHEIC(t *testing.T) {
	for ilocVersion := range 3 {
		for _, head := range []string{version, number(6) + exifPrefix} {
			t.Run(fmt.Sprint(ilocVersion, len(head)), func(t *testing.T) {
				dirty := phoneHEIC(ilocVersion, head)
				if ilocVersion == 1 { // a cópia da "mdat" não pertence a item nenhum
					at := bytes.LastIndex(dirty, []byte(photoPixels)) + len(photoPixels)
					clear(dirty[at : at+len(head)+111])
				} else {
					at := bytes.Index(dirty, []byte("idat")) + 4
					clear(dirty[at : at+len(head)+111])
				}
				out, _ := cleanBoth(t, dirty, "heic")
				if len(out) != len(dirty) || !bytes.Contains(out, []byte(photoPixels)) || !bytes.Contains(out, []byte("irot")) {
					t.Error("mexeu na foto")
				}
				kept := append([]byte(head), blankExif(6)...)
				if !bytes.Contains(out, kept) {
					t.Error("perdeu a rotação do EXIF")
				}
			})
		}
	}
}

// "iloc" com números absurdos: nada de laço sem fim nem de apagar fora do arquivo.
func TestHEICHostil(t *testing.T) {
	photo := func(iloc string) []byte {
		info := atom("iinf", version, short(1), atom("infe", "\x02\x00\x00\x00", short(1), short(0), "Exif"))
		return []byte(atom("ftyp", "heic", version) + atom("meta", version, owner("pict"), info, iloc) + atom("mdat", photoPixels))
	}
	full := strings.Repeat("\xff", 4)
	for name, iloc := range map[string]string{
		"sem iloc":            "",
		"versão desconhecida": atom("iloc", "\x09\x00\x00\x00", "\x44\x00", short(1), short(1), short(0), short(1), number(10), number(10)),
		"campos de tamanho 0": atom("iloc", "\x02\x00\x00\x00", "\x00\x00", full, full, full),
		"itens demais":        atom("iloc", "\x02\x00\x00\x00", "\x44\x00", full, full, full),
		"campo de 15 bytes":   atom("iloc", version, "\xff\xf0", short(1), short(1), short(0), strings.Repeat("\xff", 60)),
		"fora do arquivo":     atom("iloc", version, "\x44\x00", short(1), short(1), short(0), short(1), full, full),
		"posição de 64 bits":  atom("iloc", version, "\x88\x80", short(1), short(1), short(0), strings.Repeat("\x3f", 8), short(1), strings.Repeat("\x3f", 16)),
		"idat que não existe": atom("iloc", "\x01\x00\x00\x00", "\x44\x00", short(1), short(1), short(1), short(0), short(1), number(4), number(40)),
		"em outro arquivo":    atom("iloc", version, "\x44\x00", short(1), short(1), short(1), short(1), number(4), number(40)),
		"trecho de tamanho 0": atom("iloc", version, "\x44\x00", short(1), short(1), short(0), short(1), number(20), number(0)),
	} {
		t.Run(name, func(t *testing.T) {
			data := photo(iloc)
			if out, _ := clean(t, data, CutTail); !bytes.Equal(out, data) {
				t.Errorf("mexeu: %q", out)
			}
		})
	}
}
