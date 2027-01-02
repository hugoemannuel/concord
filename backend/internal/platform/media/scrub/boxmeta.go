package scrub

import (
	"encoding/binary"
	"strings"
)

// keptUserData é o que fica na "udta": título, autoria e letra, capítulos, nome e papel da faixa e
// volume. Cada fabricante inventa as suas caixas aqui (miniatura com EXIF, GPS próprio), então a
// lista é do que fica, não do que sai.
var keptUserData = map[string]bool{
	"\xa9nam": true, "\xa9ART": true, "\xa9alb": true, "\xa9gen": true, "\xa9trk": true, "\xa9wrt": true,
	"\xa9lyr": true, "\xa9cpy": true, "\xa9day": true, "\xa9too": true, "\xa9aut": true, "\xa9dir": true,
	"\xa9prd": true, "\xa9grp": true, "\xa9com": true,
	"titl": true, "auth": true, "perf": true, "gnre": true, "albm": true, "yrrc": true, "cprt": true,
	"chpl": true, "name": true, "kind": true, "tsel": true, "ludt": true, "hnti": true, "hinf": true,
}

func (s *scrubber) userData(parent box) {
	stop := s.children(parent.body, parent.end, func(b box) {
		switch {
		case b.kind == "meta":
			s.meta(b)
		case !keptUserData[b.kind]:
			s.hide(b)
		}
	})
	// O QuickTime fecha a lista com zeros; outra coisa ali é metadado que não dá para separar.
	s.rewrite(stop, parent.end-stop, nil, 0)
}

// meta limpa a caixa conforme o dono dela: "mdir" são as etiquetas de música, "mdta" as chaves do
// QuickTime, e a que lista itens é a das fotos HEIC. Dono desconhecido: sai inteira.
func (s *scrubber) meta(b box) {
	start := b.body + 4 // versão da caixa, que o QuickTime não grava
	if head := s.at(b.body, 8); head != nil && string(head[4:]) == "hdlr" {
		start = b.body
	}
	parts := map[string]box{}
	s.children(start, b.end, func(part box) {
		if _, repeated := parts[part.kind]; !repeated && metaParts[part.kind] {
			parts[part.kind] = part
		}
		if part.kind == "free" || part.kind == "skip" {
			s.hide(part)
		}
	})
	owner := ""
	if name := s.at(parts["hdlr"].body+8, 4); name != nil && parts["hdlr"].kind != "" {
		owner = string(name)
	}
	switch {
	case parts["iinf"].kind != "":
		s.photoItems(parts["iinf"], parts["iloc"], parts["idat"])
	case owner == "mdir":
		s.musicTags(parts["ilst"])
	case owner == "mdta":
		s.quickTimeValues(s.quickTimeKeys(parts["keys"]), parts["ilst"])
	default:
		s.hide(b)
	}
}

var metaParts = map[string]bool{"hdlr": true, "keys": true, "ilst": true, "iinf": true, "iloc": true, "idat": true}

// musicTags tira das etiquetas de música só o lugar: título, capa e o resto ficam.
func (s *scrubber) musicTags(list box) {
	s.children(list.body, list.end, func(b box) {
		switch b.kind {
		case "\xa9xyz", "loci", "free", "skip":
			s.hide(b)
		case "----": // etiqueta de nome livre
			text := s.at(b.body, int(min(b.end-b.body, stepSize)))
			if mentionsPlace(text) || namesPlace(string(text)) {
				s.report.Location = true
				s.hide(b)
			}
		}
	})
}

func namesPlace(name string) bool {
	name = strings.ToLower(name)
	return strings.Contains(name, "location") || strings.Contains(name, "gps")
}

// keptKeys: título, autoria e o que muda como o vídeo toca. O resto (lugar, aparelho, data) sai.
var keptKeys = map[string]bool{
	"title": true, "displayname": true, "artist": true, "performer": true, "album": true, "album_artist": true,
	"author": true, "composer": true, "genre": true, "artwork": true, "copyright": true, "track": true,
	"year": true, "encoder": true,
	"com.android.capture.fps": true, "full-frame-rate-playback-intent": true,
}

// maxKeys: um celular grava umas dez.
const maxKeys = 1024

type quickTimeKey struct{ keep, place bool }

// quickTimeKeys lê os nomes; o valor de cada um está na "ilst", pelo número (a partir de 1).
func (s *scrubber) quickTimeKeys(list box) []quickTimeKey {
	var keys []quickTimeKey
	s.children(list.body+8, list.end, func(b box) { // depois da versão e da contagem
		if len(keys) == maxKeys {
			return
		}
		name := strings.TrimPrefix(string(s.at(b.body, int(min(b.end-b.body, 128)))), "com.apple.quicktime.")
		keys = append(keys, quickTimeKey{keep: keptKeys[name], place: namesPlace(name)})
	})
	return keys
}

func (s *scrubber) quickTimeValues(keys []quickTimeKey, list box) {
	s.children(list.body, list.end, func(b box) {
		var key quickTimeKey
		if n := int64(binary.BigEndian.Uint32([]byte(b.kind))); n >= 1 && n <= int64(len(keys)) {
			key = keys[n-1]
		}
		if !key.keep {
			s.report.Location = s.report.Location || key.place
			s.hide(b)
		}
	})
}
