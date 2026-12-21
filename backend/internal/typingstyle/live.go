package typingstyle

import (
	"context"
	"sync"
	"time"
)

const (
	// liveMax: contas guardadas na memória; passou disso, sai uma qualquer.
	liveMax = 4096
	// liveTTL: rede de segurança. A troca de estilo e o bloqueio já esquecem na hora.
	liveTTL = 10 * time.Minute
	// maxBlockers: bloqueios lidos por conta. Acima disso a lista viria cortada,
	// então a frase deixa de aparecer para todos.
	maxBlockers = 1000
)

// Stored é o que o banco guarda de quem digita: o estilo e quem a bloqueou.
type Stored struct {
	Style
	BlockedBy []string
}

// Look é o estilo pronto para o evento de digitar.
type Look struct {
	Animation string
	// Phrase: "" = a frase padrão.
	Phrase string
	hidden map[string]bool
}

// Custom diz se há algo além do "está digitando" comum.
func (l Look) Custom() bool {
	return l.Phrase != "" || (l.Animation != "" && l.Animation != DefaultAnimation)
}

// HiddenFrom: viewerID bloqueou a pessoa e recebe o digitando comum.
func (l Look) HiddenFrom(viewerID string) bool { return l.hidden[viewerID] }

type source interface {
	Load(ctx context.Context, userID string) (Stored, error)
}

type liveEntry struct {
	look    Look
	expires time.Time
}

// Live guarda em memória o estilo de quem está digitando: o evento é frequente
// e não pode custar uma consulta por vez.
type Live struct {
	src source
	now func() time.Time

	mu      sync.Mutex
	entries map[string]liveEntry
	// changes conta os Forget: uma consulta que começou antes de uma troca não
	// pode guardar o estilo velho depois dela.
	changes uint64
}

func NewLive(src source) *Live {
	return &Live{src: src, now: time.Now, entries: make(map[string]liveEntry)}
}

// Look devolve o estilo da pessoa, consultando o banco só se não o tem.
func (l *Live) Look(ctx context.Context, userID string) (Look, error) {
	look, err := Look{}, error(nil)
	// Mudou algo durante a consulta (troca, bloqueio)? Lê mais uma vez.
	for kept, tries := false, 0; !kept && err == nil && tries < 2; tries++ {
		look, kept, err = l.load(ctx, userID)
	}
	return look, err
}

// load: da memória ou do banco; kept=false se algo mudou durante a consulta.
func (l *Live) load(ctx context.Context, userID string) (look Look, kept bool, err error) {
	look, changes, ok := l.cached(userID)
	if ok {
		return look, true, nil
	}
	stored, err := l.src.Load(ctx, userID)
	if err != nil {
		return Look{}, false, err
	}
	look = newLook(stored)
	return look, l.keep(userID, look, changes), nil
}

// Forget descarta a cópia da pessoa: ela trocou o estilo, ou alguém a bloqueou
// ou desbloqueou.
func (l *Live) Forget(userID string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.changes++
	delete(l.entries, userID)
}

func (l *Live) cached(userID string) (Look, uint64, bool) {
	l.mu.Lock()
	defer l.mu.Unlock()
	e, ok := l.entries[userID]
	return e.look, l.changes, ok && l.now().Before(e.expires)
}

func (l *Live) keep(userID string, look Look, changes uint64) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.changes != changes {
		return false
	}
	if _, ok := l.entries[userID]; !ok && len(l.entries) >= liveMax {
		for id := range l.entries {
			delete(l.entries, id)
			break
		}
	}
	l.entries[userID] = liveEntry{look: look, expires: l.now().Add(liveTTL)}
	return true
}

func newLook(s Stored) Look {
	if len(s.BlockedBy) > maxBlockers {
		return Look{}
	}
	look := Look{Animation: s.Animation, Phrase: s.Phrase()}
	if len(s.BlockedBy) > 0 {
		look.hidden = make(map[string]bool, len(s.BlockedBy))
		for _, id := range s.BlockedBy {
			look.hidden[id] = true
		}
	}
	return look
}
