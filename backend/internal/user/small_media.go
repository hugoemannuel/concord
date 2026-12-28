package user

import (
	"bytes"
	"context"
	"errors"
	"log"
	"os"
	"time"

	"gin-quickstart/backend/internal/platform/media"
)

// Versão pequena das fotos do perfil, para as listas: ?size=96 na mesma URL. É feita no
// primeiro pedido e guardada em disco. Um servidor antigo ignora o size e manda a original.

const (
	SmallMediaDir = "small"
	smallSize     = "96"
	smallSide     = 96
	// Abaixo disso a original já é leve: não compensa outra versão.
	smallSkipBytes = 12 << 10
	maxSmallBytes  = 256 << 10
	// smallWait: quem espera mais que isso pela vez leva a original.
	smallWait = 3 * time.Second
)

var errSmallBusy = errors.New("too many photos being resized")

// SmallMedia faz uma de cada vez: abrir foto grande gasta processador e memória, e o
// servidor de voz costuma dividir a mesma máquina.
type SmallMedia struct {
	store *media.Store
	turn  chan struct{}
	wait  time.Duration
}

func NewSmallMedia(store *media.Store) *SmallMedia {
	return &SmallMedia{store: store, turn: make(chan struct{}, 1), wait: smallWait}
}

// Open devolve a versão pequena, fazendo na hora se ainda não existe. ErrNoThumbnail: essa
// foto não tem uma; outro erro: não deu agora.
func (s *SmallMedia) Open(ctx context.Context, id string, original func() (*os.File, error)) (*os.File, error) {
	if file, err := s.store.Open(id); err == nil {
		return file, nil
	}
	ctx, cancel := context.WithTimeout(ctx, s.wait)
	defer cancel()
	select {
	case s.turn <- struct{}{}:
		defer func() { <-s.turn }()
	case <-ctx.Done():
		return nil, errSmallBusy
	}
	// Outro pedido pode ter feito enquanto este esperava a vez.
	if file, err := s.store.Open(id); err == nil {
		return file, nil
	}
	if err := s.create(id, original); err != nil {
		return nil, err
	}
	return s.store.Open(id)
}

func (s *SmallMedia) create(id string, original func() (*os.File, error)) error {
	source, err := original()
	if err != nil {
		return err
	}
	defer source.Close()
	if info, err := source.Stat(); err != nil || info.Size() <= smallSkipBytes {
		return media.ErrNoThumbnail
	}
	small, err := media.Thumbnail(source, smallSide)
	if err != nil {
		return err
	}
	if _, _, err := s.store.Save(id, bytes.NewReader(small), maxSmallBytes); err != nil {
		return err
	}
	// Trocaram ou apagaram a foto enquanto a pequena era feita: não pode sobrar.
	if again, err := original(); err != nil {
		s.remove(id)
		return err
	} else {
		again.Close()
	}
	return nil
}

func (s *SmallMedia) remove(id string) {
	if err := s.store.Remove(id); err != nil {
		log.Printf("[profile] failed to remove small media %s: %v", id, err)
	}
}
