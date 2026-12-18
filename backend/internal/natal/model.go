// Package natal: os presentes de Natal que caem com o tema ligado. O servidor
// sorteia cada leva, guarda os presentes pendentes em memória e soma os pegos
// no badge Presentes de Natal (internal/badge); o último nível dá um bônus de
// XP no dia 25/12 (level.PersonalBonus).
package natal

import (
	"errors"
	"fmt"
	"time"
)

// Raridades (kind) de um presente.
const (
	KindComum   = "comum"
	KindRaro    = "raro"
	KindDourado = "dourado"
)

// points: quanto cada raridade soma no badge.
var points = map[string]int64{KindComum: 1, KindRaro: 3, KindDourado: 10}

const (
	// BadgeKey: a categoria do badge que conta os pontos.
	BadgeKey = "presentes"
	// BonusPercent: o +1x de XP (pontos percentuais) de quem tem o último
	// nível, somado ao evento no dia de Natal.
	BonusPercent = 100
	// minInterval: o ritmo do tema é uma leva a cada 2 a 5 min; menos que
	// isso é pedido fora do relógio do cliente.
	minInterval = 110 * time.Second
	// giftTTL: quanto tempo um presente da leva pode ser pego.
	giftTTL = 60 * time.Second
)

type Gift struct {
	ID   string `json:"id"`
	Kind string `json:"kind"`
}

// Leva é o POST /natal/presentes/leva. Santa: a leva do Papai Noel dourado
// (um presente só, dourado).
type Leva struct {
	Gifts []Gift `json:"gifts"`
	Santa bool   `json:"santa"`
}

// Caught é o POST /natal/presentes/:id/pegar.
type Caught struct {
	Gained int64 `json:"gained"`
	Total  int64 `json:"total"`
}

// Boost: o bônus de XP do dia de Natal. Earned: tem o último nível; Active:
// tem e hoje é 25/12 em Brasília.
type Boost struct {
	Percent int  `json:"percent"`
	Earned  bool `json:"earned"`
	Active  bool `json:"active"`
}

// Status é o GET /natal/presentes. Open: dentro da temporada.
type Status struct {
	Total int64 `json:"total"`
	Open  bool  `json:"open"`
	Boost Boost `json:"boost"`
}

var (
	ErrNotEligible = errors.New("esta conta não pega presentes")
	ErrClosed      = errors.New("a temporada de Natal não está aberta")
	ErrNotFound    = errors.New("presente não encontrado")
)

// TooSoonError: leva pedida antes do intervalo; RetryIn em segundos.
type TooSoonError struct{ RetryIn int }

func (e *TooSoonError) Error() string {
	return fmt.Sprintf("a próxima leva sai em %d s", e.RetryIn)
}
