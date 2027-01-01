package scrub

import "encoding/binary"

const (
	tiffGPS       = 0x8825
	tiffXMP       = 700
	tiffIPTC      = 33723
	tiffPhotoshop = 34377

	maxTIFFDirs   = 32      // páginas do arquivo
	maxGPSEntries = 64      // o padrão tem 32
	maxGPSValue   = 4 << 10 // o maior de verdade é um texto curto
)

// tiffTypeSize: quantos bytes ocupa cada valor, pelo número do tipo.
var tiffTypeSize = [...]int64{0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4}

// tiffEntry é uma linha do diretório: n bytes de valor em off.
type tiffEntry struct {
	tag    uint16
	off, n int64
	inline bool // o valor coube na própria linha
}

// tiff limpa o TIFF, o DNG e os outros RAW de mesma estrutura (CR2, NEF, ARW). São arquivos para
// editar: só saem o GPS, o XMP e o IPTC.
func (s *scrubber) tiff(order binary.ByteOrder) {
	dir := int64(order.Uint32(s.at(4, 4)))
	for range maxTIFFDirs {
		entries, next := s.tiffDir(order, dir)
		for _, e := range entries {
			switch e.tag {
			case tiffGPS:
				s.tiffGPSDir(order, e)
			case tiffXMP:
				s.rewrite(e.off, e.n, nil, ' ')
			default:
				s.rewrite(e.off, e.n, nil, 0)
			}
		}
		if next == 0 {
			return
		}
		dir = next
	}
}

// tiffDir devolve as linhas do diretório que têm metadado e onde está o próximo (0 = acabou).
func (s *scrubber) tiffDir(order binary.ByteOrder, dir int64) (notes []tiffEntry, next int64) {
	count := s.at(dir, 2)
	if count == nil {
		return nil, 0
	}
	end := dir + 2 + int64(order.Uint16(count))*ifdEntrySize
	for pos := dir + 2; pos < end; pos += ifdEntrySize {
		e, ok := s.tiffEntry(order, pos)
		if !ok {
			return notes, 0
		}
		switch e.tag {
		case tiffGPS, tiffXMP, tiffIPTC, tiffPhotoshop:
			notes = append(notes, e)
		}
	}
	if link := s.at(end, 4); link != nil {
		next = int64(order.Uint32(link))
	}
	return notes, next
}

func (s *scrubber) tiffEntry(order binary.ByteOrder, pos int64) (tiffEntry, bool) {
	row := s.at(pos, ifdEntrySize)
	if row == nil {
		return tiffEntry{}, false
	}
	e := tiffEntry{tag: order.Uint16(row), off: pos + 8, inline: true}
	if kind := int(order.Uint16(row[2:])); kind < len(tiffTypeSize) {
		e.n = tiffTypeSize[kind] * int64(order.Uint32(row[4:]))
	}
	if e.n > 4 {
		e.off, e.inline = int64(order.Uint32(row[8:])), false
	}
	return e, true
}

// tiffGPSDir esvazia o diretório do GPS. Os valores saem antes das linhas que dizem onde eles
// estão: uma limpeza interrompida ainda consegue achá-los.
func (s *scrubber) tiffGPSDir(order binary.ByteOrder, pointer tiffEntry) {
	link := s.at(pointer.off, 4)
	if link == nil || !pointer.inline {
		return
	}
	dir := int64(order.Uint32(link))
	head := s.at(dir, 2)
	if head == nil {
		return
	}
	count := int64(order.Uint16(head))
	if count == 0 || count > maxGPSEntries {
		return
	}
	for i := range count {
		e, ok := s.tiffEntry(order, dir+2+i*ifdEntrySize)
		if ok && !e.inline && e.n <= maxGPSValue {
			s.rewrite(e.off, e.n, nil, 0)
		}
	}
	s.rewrite(dir+2, count*ifdEntrySize+4, nil, 0)
	s.rewrite(dir, 2, nil, 0)
}
