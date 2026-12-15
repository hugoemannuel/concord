package conduta

import (
	"context"
	"log"
	"time"

	"gin-quickstart/backend/internal/platform/media"
)

const (
	janitorEvery = time.Hour
	// janitorGrace: prova gravada há menos que isso pode ser de um banimento em andamento.
	janitorGrace = time.Hour
)

type proofDisk interface {
	List() ([]media.FileInfo, error)
	Remove(name string) error
}

type proofRefs interface {
	ProofIDs(ctx context.Context) ([]string, error)
}

// ProofJanitor apaga as imagens de prova sem registro: de servidor apagado (o
// registro some pela cascata) ou que falharam no meio do caminho.
type ProofJanitor struct {
	files proofDisk
	refs  proofRefs
	now   func() time.Time
}

func NewProofJanitor(files proofDisk, refs proofRefs) *ProofJanitor {
	return &ProofJanitor{files: files, refs: refs, now: time.Now}
}

// Run faz uma faxina na hora e repete a cada hora até o contexto acabar.
func (j *ProofJanitor) Run(ctx context.Context) {
	ticker := time.NewTicker(janitorEvery)
	defer ticker.Stop()
	for j.sweepLogged(ctx) && wait(ctx, ticker.C) {
	}
}

// sweepLogged faz uma faxina e registra a falha; sempre segue.
func (j *ProofJanitor) sweepLogged(ctx context.Context) bool {
	if err := j.Sweep(ctx); err != nil {
		log.Printf("[conduta] faxina das provas: %v", err)
	}
	return true
}

// wait espera o próximo tique; false quando o contexto acaba.
func wait(ctx context.Context, tick <-chan time.Time) bool {
	select {
	case <-ctx.Done():
		return false
	case <-tick:
		return true
	}
}

// Sweep apaga os arquivos sem registro, mais velhos que o prazo.
func (j *ProofJanitor) Sweep(ctx context.Context) error {
	ids, err := j.refs.ProofIDs(ctx)
	if err != nil {
		return err
	}
	files, err := j.files.List()
	if err != nil {
		return err
	}
	used := make(map[string]bool, len(ids))
	for _, id := range ids {
		used[id] = true
	}
	for _, f := range files {
		if f.Temp || used[f.ID] || j.now().Sub(f.ModTime) < janitorGrace {
			continue
		}
		if err := j.files.Remove(f.ID); err != nil {
			log.Printf("[conduta] apagar a prova %s: %v", f.ID, err)
		}
	}
	return nil
}
