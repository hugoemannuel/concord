package apptrace

import (
	"hash/fnv"
	"strings"
	"sync"
)

const (
	// maxShapes: quantos textos de SQL ficam em memória. O app tem algumas
	// centenas; passou do teto (SQL montado na hora), a memória recomeça.
	maxShapes = 4096
	// maxRawLen: SQL maior que isto (lote gigante) não ocupa a memória.
	maxRawLen = 16 << 10
	// maxShapeSQL: o texto que vai para a lista de consultas do painel.
	maxShapeSQL = 2000
)

// Shape é uma consulta sem os valores: o que identifica "a mesma consulta"
// entre pedidos, rotas e minutos.
type Shape struct {
	// ID é o hash do SQL normalizado inteiro (antes do corte).
	ID    uint64
	Label string
	SQL   string
	// span: o mesmo texto no corte dos exemplos (maxSQLLen).
	span string
	// control: begin, commit... Não é consulta repetida por engano.
	control bool
}

type shapeCache struct {
	mu    sync.RWMutex
	max   int
	byRaw map[string]*Shape
}

func newShapeCache(size int) *shapeCache {
	return &shapeCache{max: size, byRaw: map[string]*Shape{}}
}

var shapes = newShapeCache(maxShapes)

// ShapeOf devolve a forma da consulta. O texto do SQL é constante no código,
// então quase sempre vem da memória, sem normalizar de novo.
func ShapeOf(raw string) *Shape { return shapes.get(raw) }

func (c *shapeCache) get(raw string) *Shape {
	c.mu.RLock()
	s := c.byRaw[raw]
	c.mu.RUnlock()
	if s != nil {
		return s
	}
	s = newShape(raw)
	if len(raw) > maxRawLen {
		return s
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if len(c.byRaw) >= c.max {
		clear(c.byRaw)
	}
	c.byRaw[raw] = s
	return s
}

func newShape(raw string) *Shape {
	full := normalize(raw)
	h := fnv.New64a()
	_, _ = h.Write([]byte(full))
	label := SummarizeSQL(full)
	return &Shape{
		ID:      h.Sum64(),
		Label:   label,
		SQL:     cutUTF8(full, maxShapeSQL),
		span:    cutUTF8(full, maxSQLLen),
		control: isTxControl(label),
	}
}

func isTxControl(label string) bool {
	switch label {
	case "BEGIN", "COMMIT", "ROLLBACK", "SAVEPOINT", "RELEASE":
		return true
	default:
		return false
	}
}

// cutUTF8 corta em até n bytes sem partir uma letra ao meio (texto inválido
// faria o Postgres recusar o lote inteiro).
func cutUTF8(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return strings.ToValidUTF8(s[:n], "")
}
