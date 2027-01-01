package scrub

import (
	"bytes"
	"encoding/binary"
	"strings"
	"testing"
)

func atom(kind string, parts ...string) string {
	body := strings.Join(parts, "")
	return string(binary.BigEndian.AppendUint32(nil, uint32(len(body)+8))) + kind + body
}

// longAtom é a caixa com o tamanho em 64 bits.
func longAtom(kind, body string) string {
	return "\x00\x00\x00\x01" + kind + string(binary.BigEndian.AppendUint64(nil, uint64(len(body)+16))) + body
}

const (
	version = "\x00\x00\x00\x00"
	sound   = "amostras de audio e video"
)

func owner(kind string) string {
	return atom("hdlr", version, version, kind, strings.Repeat("\x00", 13))
}

func number(n uint32) string { return string(binary.BigEndian.AppendUint32(nil, n)) }

func value(text string) string { return atom("data", number(1), version, text) }

const xmpUUID = "\xbe\x7a\xcf\xcb\x97\xa9\x42\xe8\x9c\x71\x99\x94\x91\xe3\xaf\xac"

// phoneMovie: o "moov" com tudo que um celular, uma câmera e um programa de música põem nele.
func phoneMovie() string {
	quickTime := atom("meta", owner("mdta"),
		atom("keys", version, number(3),
			atom("mdta", "com.apple.quicktime.location.ISO6709"), atom("mdta", "com.apple.quicktime.title"), atom("mdta", "com.android.version")),
		atom("ilst", atom(number(1), value(secret)), atom(number(2), value("Meu video")), atom(number(3), value(secret)), atom(number(9), value(secret))))
	music := atom("meta", version, owner("mdir"), atom("ilst",
		atom("\xa9nam", value("Minha musica")), atom("covr", value("capa do disco")),
		atom("\xa9xyz", value(secret)),
		atom("----", atom("mean", version, "com.apple.iTunes"), atom("name", version, "GPS Location"), value(secret)),
		atom("----", atom("mean", version, "com.apple.iTunes"), atom("name", version, "iTunSMPB"), value("sem emenda"))),
		atom("free", secret))
	return atom("moov",
		atom("mvhd", strings.Repeat("\x01", 100)),
		atom("trak", atom("tkhd", version, "rotacao de 90 graus"), atom("udta", atom("name", "faixa 1"), atom("loci", version, secret)),
			atom("meta", version, owner("zzzz"), atom("xml ", secret)), atom("mdia", "stco e cia")),
		quickTime,
		atom("uuid", xmpUUID, secret),
		atom("uuid", strings.Repeat("u", 16), "de outro programa"),
		atom("udta", atom("\xa9xyz", "\x00\x12\x15\xc7+27.5916+086.5640/"+secret), atom("\xa9nam", "titulo"), atom("chpl", version, "capitulo 1"),
			atom("CNTH", secret), longAtom("XMP_", secret), music, "\x00\x00\x00\x00"),
	)
}

func TestVideo(t *testing.T) {
	start := atom("ftyp", "isom", version, "isommp42")
	media := atom("mdat", sound)
	for name, dirty := range map[string]string{
		"moov no fim":        start + atom("free", secret) + media + phoneMovie(),
		"moov no começo":     start + phoneMovie() + media,
		"sobra de outra":     start + media + phoneMovie() + "\x77\x66\x55\x44\x01\x02" + secret,
		"MOV antigo":         atom("wide") + media + phoneMovie(),
		"mdat de 64 bits":    start + longAtom("mdat", sound) + phoneMovie(),
		"mdat até o fim":     start + phoneMovie() + "\x00\x00\x00\x00mdat" + sound,
		"caixa da Samsung":   start + media + phoneMovie() + atom("sefd", secret),
		"meta solta da Sony": start + phoneMovie() + media + atom("meta", version, owner("nrtm"), atom("xml ", secret)),
	} {
		t.Run(name, func(t *testing.T) {
			out, _ := cleanBoth(t, []byte(dirty), "mp4")
			if strings.Index(dirty, sound) != bytes.Index(out, []byte(sound)) {
				t.Error("as amostras mudaram de lugar")
			}
			for _, kept := range []string{"Minha musica", "capa do disco", "sem emenda", "Meu video", "titulo", "capitulo 1", "rotacao de 90 graus", "faixa 1", "stco e cia", "de outro programa"} {
				if !bytes.Contains(out, []byte(kept)) {
					t.Errorf("perdeu %q", kept)
				}
			}
		})
	}
}

func TestVideoSemMetadadoNaoMuda(t *testing.T) {
	data := atom("ftyp", "M4A ", version) + atom("moov", atom("mvhd", "x"), atom("udta", atom("meta", version, owner("mdir"), atom("ilst", atom("\xa9nam", value("oi")))))) + atom("free", "\x00\x00") + atom("mdat", sound)
	if out, found := clean(t, []byte(data), CutTail); found.Metadata || string(out) != data {
		t.Errorf("mexeu num arquivo limpo: %+v", found)
	}
}

// Gravação cortada no meio do "mdat": fica como está, com o tamanho dela.
func TestVideoCortado(t *testing.T) {
	data := atom("ftyp", "isom", version) + phoneMovie() + atom("mdat", sound)
	for cut := 12; cut < len(data); cut++ {
		clean(t, []byte(data[:cut]), CutTail)
	}
	out, _ := clean(t, []byte(data[:len(data)-3]), CutTail)
	if !bytes.HasSuffix(out, []byte(sound[:len(sound)-3])) {
		t.Error("cortou a gravação")
	}
}

func TestOutrosDaFamilia(t *testing.T) {
	jxl := atom("JXL ", "\r\n\x87\n") + atom("ftyp", "jxl ", version) + atom("jxlc", "pixels") + atom("Exif", version, string(phoneExif(binary.BigEndian, 1))) + atom("xml ", secret)
	out, _ := cleanBoth(t, []byte(jxl), "mp4")
	if !bytes.Contains(out, []byte("pixels")) {
		t.Error("mexeu nos pixels")
	}
}
