package scrub

import (
	"context"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"time"

	"github.com/google/uuid"
)

// Count é quantos arquivos de um formato há, quantos têm algo a apagar e quantos dizem o lugar.
type Count struct{ Files, Metadata, Location int }

// Summary é o resultado da pasta, por formato (os que conhecemos). Não guarda nome nem lugar.
type Summary struct {
	Formats    map[string]*Count
	Unfinished int // não deu para abrir, ler ou gravar até o fim
}

// Folder passa pelos arquivos já guardados em dir e nas subpastas (o nome deles é um UUID; envio
// em andamento fica de fora, o Store cuida). Sem clean, só conta.
//
// Com clean, apaga no lugar: o tamanho, que está no banco, e a data, que a faxina usa, não mudam.
// Arquivo encaminhado tem dois nomes para os mesmos bytes: conta uma vez e fica limpo nos dois.
// Cancelar o ctx para entre dois arquivos, e rodar de novo continua de onde parou.
func Folder(ctx context.Context, dir string, clean bool) (Summary, error) {
	sum := Summary{Formats: map[string]*Count{}}
	linked := map[uint64]bool{}
	dir, err := filepath.EvalSymlinks(dir) // o WalkDir não entra numa pasta que é um atalho
	if err != nil {
		return sum, err
	}
	err = filepath.WalkDir(dir, func(path string, entry fs.DirEntry, err error) error {
		if errors.Is(err, fs.ErrNotExist) && path != dir {
			return nil // apagado enquanto a pasta era lida
		}
		if err != nil {
			return err
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		if !entry.Type().IsRegular() || uuid.Validate(entry.Name()) != nil {
			return nil
		}
		info, err := entry.Info()
		if err != nil || seenLink(linked, info) {
			return nil
		}
		sum.add(stored(path, info, clean))
		return nil
	})
	return sum, err
}

func (s *Summary) add(found Report, err error) {
	if errors.Is(err, fs.ErrNotExist) {
		return
	}
	if err != nil || found.Partial {
		s.Unfinished++
	}
	if err != nil || found.Format == "" {
		return
	}
	count := s.Formats[found.Format]
	if count == nil {
		count = &Count{}
		s.Formats[found.Format] = count
	}
	count.Files++
	if found.Metadata {
		count.Metadata++
	}
	if found.Location {
		count.Location++
	}
}

// stored olha ou limpa um arquivo guardado.
func stored(path string, info fs.FileInfo, clean bool) (Report, error) {
	mode := os.O_RDONLY
	if clean {
		mode = os.O_RDWR
	}
	f, err := os.OpenFile(path, mode, 0)
	if err != nil {
		return Report{}, err
	}
	defer f.Close()
	if !clean {
		return Inspect(f, info.Size())
	}
	found, err := Clean(f, info.Size(), ZeroTail)
	if found.Metadata {
		err = errors.Join(err, f.Sync(), os.Chtimes(path, time.Time{}, info.ModTime()))
	}
	return found, err
}
