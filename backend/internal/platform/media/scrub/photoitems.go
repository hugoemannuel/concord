package scrub

import (
	"bytes"
	"encoding/binary"
)

// Fotos HEIC e AVIF: a "iinf" lista os itens (imagem, EXIF, XMP) e a "iloc" diz onde cada um está.
// A rotação é outra propriedade ("irot") e não passa por aqui.

// maxPhotoNotes: uma foto tem um EXIF e um ou dois XMP.
const maxPhotoNotes = 4096

// photoNote é um trecho de EXIF ou XMP no arquivo.
type photoNote struct {
	xmp, split bool // split: um item em vários trechos
	off, n     int64
}

func (s *scrubber) photoItems(info, places, data box) {
	for _, note := range s.photoNotes(s.photoNoteIDs(info), places, data) {
		switch {
		case note.split:
			s.rewrite(note.off, note.n, nil, ' ')
		case note.xmp:
			s.rewriteXMP(note.off, note.n)
		default:
			s.photoExif(note.off, note.n)
		}
	}
}

// photoExif: antes do EXIF vêm 4 bytes com quantos pular até ele (os do "Exif\0\0", se houver).
func (s *scrubber) photoExif(off, n int64) {
	now := s.at(off, int(min(n, s.size-off, windowSize)))
	prefix := []byte{0, 0, 0, 0}
	if bytes.HasPrefix(now, []byte("\x00\x00\x00\x06"+exifPrefix)) {
		prefix = now[:10]
	}
	if len(now) < len(prefix) {
		prefix = nil
	}
	s.keepTurn(off, n, prefix, now)
}

// photoNoteIDs devolve os itens de EXIF (false) e de XMP (true).
func (s *scrubber) photoNoteIDs(info box) map[int64]bool {
	notes := map[int64]bool{}
	start := info.body + 6 // versão e contagem de 16 bits
	if version := s.at(info.body, 1); version != nil && version[0] > 0 {
		start += 2
	}
	s.children(start, info.end, func(b box) {
		if b.kind != "infe" || len(notes) == maxPhotoNotes {
			return
		}
		entry := s.at(b.body, int(min(b.end-b.body, stepSize)))
		id, kind := photoItem(entry)
		// O item "mime" diz o tipo dele depois do nome.
		xmp := kind == "mime" && bytes.Contains(entry, []byte("application/rdf+xml"))
		if xmp || kind == "Exif" {
			notes[id] = xmp
		}
	})
	return notes
}

// photoItem lê o número e o tipo do item: versão, número (16 bits; 32 na versão 3), proteção, tipo.
func photoItem(entry []byte) (id int64, kind string) {
	switch {
	case len(entry) >= 12 && entry[0] == 2:
		return int64(binary.BigEndian.Uint16(entry[4:])), string(entry[8:12])
	case len(entry) >= 14 && entry[0] == 3:
		return int64(binary.BigEndian.Uint32(entry[4:])), string(entry[10:14])
	}
	return 0, ""
}

// photoNotes acha na "iloc" os trechos dos itens pedidos. Lê tudo antes de apagar.
func (s *scrubber) photoNotes(ids map[int64]bool, places, data box) []photoNote {
	r := placeReader{fieldReader: fieldReader{s: s, pos: places.body, end: places.end}, data: data}
	count := r.header()
	var notes []photoNote
	for ; count > 0 && !r.bad && len(notes) < maxPhotoNotes; count-- {
		id, extents := r.item()
		xmp, wanted := ids[id]
		for _, at := range r.extents(extents, wanted && r.inside) {
			notes = append(notes, photoNote{xmp: xmp, split: extents > 1, off: at[0], n: at[1]})
		}
	}
	return notes
}

// placeReader lê a "iloc". Os campos dela têm o tamanho que o cabeçalho disser.
type placeReader struct {
	fieldReader
	version                              int64
	idSize                               int
	offSize, lenSize, baseSize, pickSize int

	data   box
	base   int64 // de onde contam as posições do item da vez
	inside bool  // o item está neste arquivo
}

// header devolve quantos itens há; 0 se a caixa não serve (sem posições, um laço de trechos que
// não ocupam nada não teria fim).
func (r *placeReader) header() int64 {
	r.version = r.uint(1)
	r.uint(3)
	sizes := int(r.uint(2))
	r.offSize, r.lenSize, r.baseSize = sizes>>12, sizes>>8&15, sizes>>4&15
	if r.offSize+r.lenSize == 0 || r.version > 2 {
		return 0
	}
	if r.version > 0 {
		r.pickSize = sizes & 15
	}
	r.idSize = 2
	if r.version == 2 {
		r.idSize = 4
	}
	return r.uint(r.idSize)
}

// item lê o começo de um item: o número e quantos trechos ele tem.
func (r *placeReader) item() (id, extents int64) {
	id = r.uint(r.idSize)
	method := int64(0)
	if r.version > 0 {
		method = r.uint(2) & 15
	}
	r.inside = r.uint(2) == 0 && method <= 1
	r.base = r.uint(r.baseSize)
	if method == 1 { // dentro da "idat"
		r.base += r.data.body
		r.inside = r.inside && r.data.kind != ""
	}
	return id, r.uint(2)
}

// extents lê os trechos do item (posição e tamanho) e, com keep, devolve os que caem no arquivo.
func (r *placeReader) extents(count int64, keep bool) (found [][2]int64) {
	for ; count > 0 && !r.bad; count-- {
		r.uint(r.pickSize)
		off := r.base + r.uint(r.offSize)
		n := r.uint(r.lenSize)
		if keep && !r.bad && off > 0 && off < r.s.size && len(found) < maxPhotoNotes {
			found = append(found, [2]int64{off, n})
		}
	}
	return found
}

// fieldReader lê números em sequência. Passou do fim ou não cabe: bad, e daí em diante só zeros.
type fieldReader struct {
	s        *scrubber
	pos, end int64
	bad      bool
}

func (r *fieldReader) uint(size int) int64 {
	if size == 0 || r.bad {
		return 0
	}
	field := r.s.at(r.pos, size)
	if field == nil || r.pos+int64(size) > r.end || size > 8 {
		r.bad = true
		return 0
	}
	r.pos += int64(size)
	value := uint64(0)
	for _, b := range field {
		value = value<<8 | uint64(b)
	}
	if value > 1<<62 {
		r.bad = true
		return 0
	}
	return int64(value)
}
