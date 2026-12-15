package comunicado

import "sync"

// tracker: o andamento do envio em curso, lido pela aba enquanto o POST roda.
// Só o envio (um por vez) escreve; a leitura vem de outros pedidos.
type tracker struct {
	mu  sync.Mutex
	cur *Progress
}

func (t *tracker) start(p Progress) {
	t.mu.Lock()
	defer t.mu.Unlock()
	t.cur = &p
}

func (t *tracker) step(ok bool) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.cur == nil {
		return
	}
	if ok {
		t.cur.Sent++
	} else {
		t.cur.Failed++
	}
}

func (t *tracker) done() {
	t.mu.Lock()
	defer t.mu.Unlock()
	t.cur = nil
}

// snapshot: uma cópia (nil: nada em andamento).
func (t *tracker) snapshot() *Progress {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.cur == nil {
		return nil
	}
	p := *t.cur
	return &p
}
