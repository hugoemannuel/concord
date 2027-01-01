package scrub

import (
	"bytes"
	"strings"
	"testing"
	"time"
)

// Arquivos montados para prender o leitor: cada um tem de acabar logo.
func TestArquivoArmadilhaAcabaLogo(t *testing.T) {
	const n = 1 << 20
	info := atom("iinf", version, short(1), atom("infe", "\x02\x00\x00\x00", short(1), short(0), "Exif", "\x00"))
	heic := func(iloc ...string) string {
		return atom("ftyp", "heic", version) + atom("meta", version, owner("pict"), info, atom("iloc", iloc...)) + atom("mdat", strings.Repeat("\x01", n))
	}
	for name, trap := range map[string]struct {
		data    string
		partial bool
	}{
		"mil vezes o arquivo inteiro": {heic(version, "\x44\x00", short(1), short(1), short(0), short(3000), strings.Repeat(number(300)+number(n), 3000)), true},
		"trechos que não ocupam nada": {heic(version, "\x00\x00", short(65535), strings.Repeat(short(9)+short(0)+short(65535), 65535)), false},
		"blocos mínimos de PNG":       {pngSignature + strings.Repeat("\x00\x00\x00\x00tEXt\x00\x00\x00\x00", n/2), false},
		"caixas mínimas":              {atom("ftyp", "isom", version) + atom("moov", strings.Repeat(atom("skip"), n)), false},
		"marcadores de JPEG":          {"\xff\xd8\xff" + strings.Repeat("\xe1\x00\x03x\xff", n), false},
		"pontas de diretório":         {"II*\x00\x08\x00\x00\x00\xff\xff" + strings.Repeat("\xbc\x02\x01\x00\x00\x00\x10\x00\x00\x00\x00\x00", n/4), true},
	} {
		t.Run(name, func(t *testing.T) {
			started := time.Now()
			found, err := Clean(&memFile{data: bytes.Clone([]byte(trap.data))}, int64(len(trap.data)), ZeroTail)
			if err != nil || found.Partial != trap.partial {
				t.Errorf("%+v, %v", found, err)
			}
			if spent := time.Since(started); spent > 5*time.Second {
				t.Errorf("demorou %s", spent)
			}
		})
	}
}
