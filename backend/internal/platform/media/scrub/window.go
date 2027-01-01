package scrub

import (
	"errors"
	"io"
)

// File é o arquivo a limpar: leitura e escrita por posição (os.File).
type File interface {
	io.ReaderAt
	io.WriterAt
}

// windowSize é toda a memória do conteúdo: o arquivo nunca é carregado inteiro.
const windowSize = 32 << 10

// errTangled: o arquivo manda ler os mesmos bytes vezes demais. Só um arquivo montado para isso
// chega aqui; o teto impede que ele prenda o servidor.
var errTangled = errors.New("tangled file")

// window é um pedaço do arquivo na memória. O que muda nela vai para o disco quando ela anda.
type window struct {
	r      io.ReaderAt
	w      io.WriterAt // nil: só olha, não grava
	size   int64
	buf    []byte
	off    int64
	dirty  bool
	budget int64 // quantos bytes ainda pode ler
	err    error
}

func newWindow(r io.ReaderAt, w io.WriterAt, size int64) window {
	return window{r: r, w: w, size: size, buf: make([]byte, 0, windowSize), budget: 8*size + 1<<20}
}

// from devolve o que há na janela a partir de off, com pelo menos n bytes; nil se off+n passa do
// fim do arquivo ou se a leitura falhou. Vale até a próxima chamada.
func (w *window) from(off int64, n int) []byte {
	if w.err != nil || n <= 0 || n > windowSize || off < 0 || off > w.size-int64(n) {
		return nil
	}
	if off < w.off || off+int64(n) > w.off+int64(len(w.buf)) {
		if w.load(off); w.err != nil {
			return nil
		}
	}
	return w.buf[off-w.off:]
}

// at é o from com exatamente n bytes.
func (w *window) at(off int64, n int) []byte {
	if found := w.from(off, n); found != nil {
		return found[:n]
	}
	return nil
}

func (w *window) load(off int64) {
	w.flush()
	n := min(windowSize, w.size-off)
	w.budget -= n
	if w.err == nil && w.budget < 0 {
		w.err = errTangled
	}
	if w.err != nil {
		return
	}
	w.buf, w.off = w.buf[:n], off
	if read, err := w.r.ReadAt(w.buf, off); int64(read) < n {
		w.buf, w.err = w.buf[:0], err
	}
}

func (w *window) flush() {
	if w.dirty && w.w != nil && w.err == nil {
		_, w.err = w.w.WriteAt(w.buf, w.off)
	}
	w.dirty = false
}
