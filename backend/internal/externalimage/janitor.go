package externalimage

import (
	"context"
	"log"
	"time"
)

// Faxina: apaga a cópia que nenhuma mensagem usa mais, traz para dentro da cota o
// dono que passou dela e, se a pasta ainda estiver acima do teto, tira as que estão
// há mais tempo sem uso, começando por quem mais ocupa.

const (
	sweepEvery = time.Hour
	// grace: a cópia nasce antes da mensagem, e uma resposta efêmera nem é
	// gravada; mais nova que isso pode estar em uso.
	grace      = 2 * time.Hour
	sweepBatch = 1000
)

// Run faz uma faxina na hora e repete a cada hora até o contexto acabar.
func (s *Store) Run(ctx context.Context) {
	ticker := time.NewTicker(sweepEvery)
	defer ticker.Stop()
	for {
		if removed, err := s.Sweep(ctx); err != nil {
			log.Printf("[imagem de fora] faxina: %v", err)
		} else if removed > 0 {
			log.Printf("[imagem de fora] faxina: %d arquivo(s) apagado(s)", removed)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// Sweep devolve quantos arquivos apagou. Sem ler o banco, não apaga nada.
func (s *Store) Sweep(ctx context.Context) (int, error) {
	before := s.now().Add(-grace)
	dropped, err := s.index.DropUnused(ctx, before, sweepBatch)
	removed := s.removeAll(dropped)
	if err != nil {
		return removed, err
	}
	// Com folga (90%), para o dono não ficar sem imagem nova até a próxima faxina.
	over, err := s.index.DropOverQuota(ctx, before, s.ownerQuota/10*9)
	removed += s.removeAll(over)
	if err != nil {
		return removed, err
	}
	trimmed, err := s.trim(ctx, before)
	removed += trimmed
	if err != nil {
		return removed, err
	}
	orphans, err := s.orphans(ctx, before)
	return removed + s.removeAll(orphans), err
}

// trim traz a pasta de volta a 90% do teto (com folga, a próxima mensagem não
// esbarra nele de novo) e acerta o tamanho em memória.
func (s *Store) trim(ctx context.Context, before time.Time) (int, error) {
	total, err := s.index.TotalBytes(ctx)
	if err != nil {
		return 0, err
	}
	s.used.Store(total)
	if total <= s.maxTotal {
		return 0, nil
	}
	oldest, err := s.index.DropOldest(ctx, before, total-s.maxTotal/10*9)
	removed := s.removeAll(oldest)
	if err != nil {
		return removed, err
	}
	if total, err = s.index.TotalBytes(ctx); err == nil {
		s.used.Store(total)
	}
	return removed, err
}

func (s *Store) removeAll(names []string) int {
	for _, name := range names {
		s.remove(name)
	}
	return len(names)
}

// orphans: arquivos sem linha no banco (o processo caiu no meio do download).
func (s *Store) orphans(ctx context.Context, before time.Time) ([]string, error) {
	files, err := s.files.List()
	if err != nil {
		return nil, err
	}
	names := map[string]string{} // nome do arquivo -> id
	var ids []string
	for _, f := range files {
		if f.ModTime.Before(before) {
			names[f.Name] = f.ID
			ids = append(ids, f.ID)
		}
	}
	known, err := s.index.Known(ctx, ids)
	if err != nil {
		return nil, err
	}
	var out []string
	for name, id := range names {
		if name != id || !known[id] {
			out = append(out, name)
		}
	}
	return out, nil
}
