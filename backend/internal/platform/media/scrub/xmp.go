package scrub

// blankXMP é um XMP sem nada dentro. Só espaços também serviria, mas alguns programas reclamam de
// um XMP que não é XML.
const blankXMP = `<x:xmpmeta xmlns:x="adobe:ns:meta/"></x:xmpmeta>`

// rewriteXMP troca o XMP que ocupa n bytes em off por um vazio, completado com espaços.
func (s *scrubber) rewriteXMP(off, n int64) {
	if n < int64(len(blankXMP)) {
		s.rewrite(off, n, nil, ' ')
		return
	}
	s.rewrite(off, n, []byte(blankXMP), ' ')
}
