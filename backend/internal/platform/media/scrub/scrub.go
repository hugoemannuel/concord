// Package scrub apaga dos arquivos enviados o que o aparelho anotou: onde a foto ou o vídeo foi
// feito, aparelho, data, programa. Nada é reaberto nem recomprimido: o metadado é sobrescrito no
// lugar, sem mudar o tamanho dos blocos, então os pixels e as posições internas ficam iguais.
//
// Os bytes vêm de fora. Todo tamanho e toda posição são conferidos contra o arquivo, a memória é
// fixa (windowSize) e há um teto de leitura. Arquivo que não dá para entender fica como está: a
// limpeza só devolve erro quando o disco falha. docs/adr/0169-midia-sem-localizacao.md.
package scrub

import (
	"bytes"
	"encoding/binary"
	"errors"
	"io"
)

// Report é o que havia no arquivo.
type Report struct {
	Format   string // vazio: um formato que não conhecemos
	Size     int64  // onde o arquivo passa a terminar
	Metadata bool   // havia algo a apagar
	Location bool   // e dizia o lugar
	Partial  bool   // arquivo montado para prender o leitor: não foi até o fim
}

// Tail diz o que fazer com o que sobra depois do fim da imagem (foto extra, vídeo da "foto em
// movimento"), que traz o GPS dele.
type Tail bool

const (
	CutTail  Tail = false // Report.Size diz onde cortar; quem chama corta
	ZeroTail Tail = true  // vira zeros: o tamanho do arquivo já está no banco
)

// Clean apaga os metadados de f, que tem size bytes.
func Clean(f File, size int64, tail Tail) (Report, error) {
	return run(&scrubber{window: newWindow(f, f, size), tail: tail})
}

// Inspect diz o que o Clean apagaria, sem mudar nada.
func Inspect(r io.ReaderAt, size int64) (Report, error) {
	return run(&scrubber{window: newWindow(r, nil, size), tail: ZeroTail})
}

type scrubber struct {
	window
	tail   Tail
	report Report
	want   [stepSize]byte
	seen   []byte // o fim do pedaço anterior com o atual (ver spot)
}

func run(s *scrubber) (Report, error) {
	s.report.Size = s.size
	if format, clean := s.detect(); clean != nil {
		s.report.Format = format
		clean()
	}
	s.flush()
	if errors.Is(s.err, errTangled) {
		s.report.Partial, s.err = true, nil
	}
	return s.report, s.err
}

// detect escolhe o formato pelos bytes, nunca pelo nome nem pelo tipo declarado.
func (s *scrubber) detect() (string, func()) {
	head := s.at(0, int(min(s.size, 12)))
	switch {
	case len(head) < 12:
		return "", nil
	case bytes.HasPrefix(head, []byte("\xff\xd8\xff")):
		return "jpeg", s.jpeg
	case bytes.HasPrefix(head, []byte(pngSignature)):
		return "png", s.png
	case bytes.HasPrefix(head, []byte("RIFF")) && string(head[8:]) == "WEBP":
		return "webp", s.webp
	case bytes.HasPrefix(head, []byte("II*\x00")):
		return "tiff", func() { s.tiff(binary.LittleEndian) }
	case bytes.HasPrefix(head, []byte("MM\x00*")):
		return "tiff", func() { s.tiff(binary.BigEndian) }
	case s.startsWithBox(head):
		return boxFormat(string(head[8:])), s.boxes
	}
	return "", nil
}

const stepSize = 4 << 10

// rewrite deixa os n bytes de off iguais a head seguido de fill. O que já está assim não conta
// como metadado nem é gravado: limpar de novo não muda nada.
func (s *scrubber) rewrite(off, n int64, head []byte, fill byte) {
	s.seen = s.seen[:0]
	for n = min(n, s.size-off); n > 0; {
		step := min(n, stepSize)
		now := s.at(off, int(step))
		if now == nil {
			return
		}
		want := s.want[:step]
		used := copy(want, head)
		for i := range want[used:] {
			want[used+i] = fill
		}
		if !bytes.Equal(now, want) {
			s.report.Metadata = true
			s.spot(now)
			copy(now, want)
			s.dirty = true
		}
		head = head[used:]
		off, n = off+step, n-step
	}
}

// locationMarks: trechos que só existem onde há um lugar anotado.
var locationMarks = [][]byte{
	[]byte("\x00\x02\x00\x05\x00\x00\x00\x03"), // GPSLatitude do EXIF (tag 2, três frações)
	[]byte("\x02\x00\x05\x00\x03\x00\x00\x00"), // idem, little-endian
	[]byte("GPSLatitude"),                      // XMP e textos
	[]byte("ISO6709"),                          // QuickTime
	[]byte("\xa9xyz"),                          // MP4
	[]byte("loci\x00\x00\x00\x00"),             // 3GP
}

const longestMark = 11

// spot procura um lugar anotado no pedaço que vai ser apagado. Guarda o fim do pedaço anterior
// para achar também a marca que caiu na emenda.
func (s *scrubber) spot(chunk []byte) {
	if s.report.Location {
		return
	}
	tail := s.seen[max(0, len(s.seen)-longestMark):]
	s.seen = append(s.seen[:0], tail...)
	s.seen = append(s.seen, chunk...)
	s.report.Location = mentionsPlace(s.seen)
}

func mentionsPlace(data []byte) bool {
	for _, mark := range locationMarks {
		if bytes.Contains(data, mark) {
			return true
		}
	}
	return false
}

// endAt: a imagem acaba em end; o que vem depois não é dela.
func (s *scrubber) endAt(end int64) {
	switch {
	case s.err != nil || end >= s.size:
	case s.tail == ZeroTail:
		s.rewrite(end, s.size-end, nil, 0)
	default:
		s.report.Metadata = true
		s.report.Size = end
	}
}
