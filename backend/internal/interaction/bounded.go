package interaction

import (
	"container/list"
	"sync"
	"time"
)

// bounded guarda valores em memória com três tetos: quantos, quantos bytes e por
// quanto tempo desde o último put. Acima deles sai o mais antigo.
type bounded[V any] struct {
	max, maxBytes int
	ttl           time.Duration

	mu    sync.Mutex
	items map[string]*list.Element
	order *list.List // do mais antigo para o mais novo
	bytes int
}

type boundedItem[V any] struct {
	key     string
	value   V
	size    int
	expires time.Time
}

func newBounded[V any](max, maxBytes int, ttl time.Duration) *bounded[V] {
	return &bounded[V]{max: max, maxBytes: maxBytes, ttl: ttl, items: map[string]*list.Element{}, order: list.New()}
}

// put grava (ou troca) e devolve o que saiu para caber.
func (b *bounded[V]) put(key string, value V, size int) (evicted []V) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.drop(b.items[key])
	b.items[key] = b.order.PushBack(&boundedItem[V]{key: key, value: value, size: size, expires: time.Now().Add(b.ttl)})
	b.bytes += size
	for front := b.order.Front(); front != nil && b.excess(front); front = b.order.Front() {
		evicted = append(evicted, front.Value.(*boundedItem[V]).value)
		b.drop(front)
	}
	return evicted
}

func (b *bounded[V]) excess(front *list.Element) bool {
	return len(b.items) > b.max || b.bytes > b.maxBytes || !time.Now().Before(front.Value.(*boundedItem[V]).expires)
}

func (b *bounded[V]) drop(e *list.Element) {
	if e == nil {
		return
	}
	item := b.order.Remove(e).(*boundedItem[V])
	delete(b.items, item.key)
	b.bytes -= item.size
}

func (b *bounded[V]) get(key string) (value V, ok bool) {
	b.mu.Lock()
	defer b.mu.Unlock()
	e := b.items[key]
	if e == nil || !time.Now().Before(e.Value.(*boundedItem[V]).expires) {
		return value, false
	}
	return e.Value.(*boundedItem[V]).value, true
}

func (b *bounded[V]) remove(key string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.drop(b.items[key])
}

func (b *bounded[V]) all() []V {
	b.mu.Lock()
	defer b.mu.Unlock()
	out := make([]V, 0, len(b.items))
	for e := b.order.Front(); e != nil; e = e.Next() {
		out = append(out, e.Value.(*boundedItem[V]).value)
	}
	return out
}
