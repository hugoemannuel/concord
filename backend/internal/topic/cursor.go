package topic

import (
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
)

// Cursor é a posição na lista: o horário que ordena e o id, que desempata.
type Cursor struct {
	At time.Time
	ID string
}

// Encode escreve o cursor como o app o devolve no pedido seguinte.
func (c Cursor) Encode() string { return fmt.Sprintf("%d_%s", c.At.UnixMicro(), c.ID) }

// ParseCursor lê o cursor do pedido ("" = primeira página).
func ParseCursor(raw string) (*Cursor, error) {
	if raw == "" {
		return nil, nil
	}
	micros, id, ok := strings.Cut(raw, "_")
	at, err := strconv.ParseInt(micros, 10, 64)
	if _, idErr := uuid.Parse(id); !ok || err != nil || idErr != nil {
		return nil, ErrInvalidCursor
	}
	return &Cursor{At: time.UnixMicro(at).UTC(), ID: id}, nil
}

// PageLimit: o tamanho pedido, dentro do teto.
func PageLimit(raw string) int {
	n, err := strconv.Atoi(raw)
	if err != nil || n <= 0 || n > MaxPageSize {
		return PageSize
	}
	return n
}
