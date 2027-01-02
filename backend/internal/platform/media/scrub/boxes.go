package scrub

import "encoding/binary"

// MP4, M4A, MOV, 3GP, HEIC e AVIF são caixas dentro de caixas: tamanho, nome e conteúdo. Apagar
// uma é trocar o nome dela por "free" (espaço livre, que todo leitor pula) e zerar o conteúdo: o
// tamanho não muda e as posições de áudio e vídeo (stco, co64) continuam certas.

type box struct {
	kind           string
	off, body, end int64
	over           bool // diz ser maior do que o lugar onde está
	open           bool // sem tamanho: vai até o fim do arquivo; só vale fora das outras
}

// firstBoxes: por onde um arquivo destes começa. O MOV antigo não tem "ftyp"; "JXL " e "jP  " são
// o JPEG XL e o JPEG 2000.
var firstBoxes = map[string]bool{
	"ftyp": true, "moov": true, "mdat": true, "wide": true, "free": true, "skip": true, "pnot": true,
	"JXL ": true, "jP  ": true,
}

var photoBrands = map[string]bool{
	"heic": true, "heix": true, "heim": true, "heis": true, "hevc": true, "mif1": true, "msf1": true,
	"avif": true, "avis": true,
}

func boxFormat(brand string) string {
	if photoBrands[brand] {
		return "heic"
	}
	return "mp4"
}

// startsWithBox: a primeira caixa precisa caber no arquivo, senão um texto com "free" no lugar
// certo passaria por vídeo.
func (s *scrubber) startsWithBox(head []byte) bool {
	if !firstBoxes[string(head[4:8])] {
		return false
	}
	first, ok := s.box(0, s.size)
	return ok && !first.over
}

// fileNotes são as caixas soltas no arquivo que só têm metadado: a da Samsung, o vídeo da foto em
// movimento e, no JPEG XL, o EXIF e o XMP.
var fileNotes = map[string]bool{
	"free": true, "skip": true, "sefd": true, "mpvd": true, "Exif": true, "xml ": true, "brob": true,
}

// truncatable: se uma destas passa do fim, o arquivo foi cortado; qualquer outra é lixo.
var truncatable = map[string]bool{"mdat": true, "moov": true, "moof": true, "meta": true}

func (s *scrubber) boxes() {
	complete := false
	for pos := int64(0); pos < s.size; {
		b, ok := s.box(pos, s.size)
		if !ok || !printable(b.kind) || b.over && !truncatable[b.kind] {
			if complete {
				s.endAt(pos)
			}
			return
		}
		s.fileBox(b)
		complete = complete || b.kind == "moov" || b.kind == "meta"
		pos = b.end
	}
}

func (s *scrubber) fileBox(b box) {
	switch {
	case b.kind == "moov":
		s.movie(b)
	case fileNotes[b.kind]:
		s.hide(b)
	default:
		s.commonBox(b)
	}
}

// movie limpa o "moov" e, dentro dele, cada faixa ("trak").
func (s *scrubber) movie(parent box) {
	s.children(parent.body, parent.end, func(b box) {
		switch {
		case b.kind == "trak" && parent.kind == "moov":
			s.movie(b)
		case b.kind == "free" || b.kind == "skip":
			s.hide(b)
		default:
			s.commonBox(b)
		}
	})
}

// commonBox: as caixas de metadado que valem para o arquivo, para o filme e para a faixa.
func (s *scrubber) commonBox(b box) {
	switch b.kind {
	case "udta":
		s.userData(b)
	case "meta":
		s.meta(b)
	case "uuid":
		if id := s.at(b.body, 16); id != nil && noteUUIDs[string(id)] {
			s.hide(b)
		}
	}
}

// noteUUIDs: XMP, a ficha de origem C2PA e o EXIF do JPEG 2000.
var noteUUIDs = map[string]bool{
	"\xbe\x7a\xcf\xcb\x97\xa9\x42\xe8\x9c\x71\x99\x94\x91\xe3\xaf\xac": true,
	"\xd8\xfe\xc3\xd6\x1b\x0e\x48\x3c\x92\x97\x58\x28\x87\x7e\xc4\x81": true,
	"JpgTiffExif->JP2": true,
}

// box lê a caixa de pos, que não pode passar de limit. ok falso: não há uma caixa ali.
func (s *scrubber) box(pos, limit int64) (b box, ok bool) {
	head := s.at(pos, 8)
	if head == nil || pos+8 > limit {
		return box{}, false
	}
	b = box{kind: string(head[4:]), off: pos, body: pos + 8}
	size := int64(binary.BigEndian.Uint32(head))
	switch size {
	case 0:
		size, b.open = limit-pos, true
	case 1: // o tamanho de verdade vem depois do nome
		long := s.at(pos+8, 8)
		if long == nil {
			return box{}, false
		}
		size, b.body = int64(binary.BigEndian.Uint64(long)), pos+16
	}
	if size < b.body-pos {
		return box{}, false
	}
	b.over = size > limit-pos
	b.end = pos + min(size, limit-pos)
	return b, b.body <= b.end
}

// children visita as caixas entre from e end e devolve onde parou: antes de end, sobrou algo que
// não é caixa.
func (s *scrubber) children(from, end int64, visit func(box)) int64 {
	for from < end {
		b, ok := s.box(from, end)
		if !ok || b.open {
			return from
		}
		visit(b)
		from = b.end
	}
	return end
}

func (s *scrubber) hide(b box) {
	if b.body == b.off+8 {
		s.rewrite(b.off+4, b.end-b.off-4, []byte("free"), 0)
		return
	}
	s.rewrite(b.off+4, 4, []byte("free"), 0)
	s.rewrite(b.body, b.end-b.body, nil, 0)
}

// printable: nome de caixa é texto (o © abre os do QuickTime).
func printable(kind string) bool {
	for i := range len(kind) {
		if c := kind[i]; (c < ' ' || c > '~') && c != 0xa9 {
			return false
		}
	}
	return true
}
