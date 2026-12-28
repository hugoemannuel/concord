// Package xpevent: eventos de XP multiplicado (issue #728, ADR 0090). O
// feriado nacional vale o dia todo; os outros são sorteados de vez em quando
// (Draw) e gravados antes, para sobreviver a reinício.
package xpevent

import (
	"slices"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

// Kind é o tipo do evento; o cliente traduz em nome e ícone.
type Kind string

const (
	KindWeekend   Kind = "weekend"
	KindHappyHour Kind = "happy_hour"
	KindMadrugada Kind = "madrugada"
	KindFeriado   Kind = "feriado"
	KindSurpresa  Kind = "surpresa"
	KindMaratona  Kind = "maratona"
)

// randomKinds: os tipos que o sorteio escolhe (o feriado é fixo).
var randomKinds = []Kind{KindWeekend, KindHappyHour, KindMadrugada, KindSurpresa, KindMaratona}

// manualPercents: multiplicadores permitidos em eventos manuais (2x a 5x).
var manualPercents = []int{200, 300, 400, 500}

// MaxTitleRunes: tamanho máximo do título opcional de um evento manual.
const MaxTitleRunes = 80

// percent é o multiplicador do tipo em % (200 = 2x).
func (k Kind) percent() int {
	if k == KindFeriado {
		return 300
	}
	return 200
}

// valid: tipo conhecido (o disparo manual aceita qualquer um, menos o feriado).
func (k Kind) valid() bool {
	for _, rk := range randomKinds {
		if rk == k {
			return true
		}
	}
	return false
}

// Event é uma janela de XP multiplicado.
type Event struct {
	// ID 0 = feriado (calculado, não gravado).
	ID       int64     `json:"id"`
	Kind     Kind      `json:"kind"`
	Title    string    `json:"title,omitempty"`
	Percent  int       `json:"percent"`
	StartsAt time.Time `json:"starts_at"`
	EndsAt   time.Time `json:"ends_at"`
	// Holiday: nome do feriado (só no Feriado Especial).
	Holiday string `json:"holiday,omitempty"`
	// Manual: disparado pelo time tech; ganha dos outros enquanto durar.
	Manual bool `json:"-"`
	// CancelledAt: preenchido quando cancelado (só uso interno e do painel).
	CancelledAt *time.Time `json:"-"`
}

const (
	maxDrawnDuration   = 24 * time.Hour
	maxWeekendDuration = 48 * time.Hour
)

// maxDuration: 7 dias para evento manual; nos sorteados, 48 h para weekend e 24 h nos demais.
func maxDuration(kind Kind, manual bool) time.Duration {
	if manual {
		return maxManual
	}
	if kind == KindWeekend {
		return maxWeekendDuration
	}
	return maxDrawnDuration
}

// cleanTitle limpa as pontas e barra símbolos de controle ou texto acima do limite.
func cleanTitle(raw string) (string, bool) {
	s := strings.TrimSpace(raw)
	if utf8.RuneCountInString(s) > MaxTitleRunes || strings.ContainsFunc(s, unicode.IsControl) {
		return "", false
	}
	return s, true
}

// resolvePercent devolve o multiplicador final (0 assume o padrão do tipo).
func resolvePercent(percent int, kind Kind, manual bool) (int, bool) {
	if percent == 0 {
		return kind.percent(), true
	}
	if !manual {
		return percent, percent == kind.percent()
	}
	return percent, slices.Contains(manualPercents, percent)
}

// overlaps: as duas janelas [StartsAt, EndsAt) compartilham algum instante.
func overlaps(a, b Event) bool {
	return a.StartsAt.Before(b.EndsAt) && b.StartsAt.Before(a.EndsAt)
}

// AdminEvent é a visão de um evento no painel do time (/api/admin/xp-events),
// expondo origem, cancelamento e situação derivada sem mudar o contrato público.
type AdminEvent struct {
	ID          int64      `json:"id"`
	Kind        Kind       `json:"kind"`
	Title       string     `json:"title,omitempty"`
	Percent     int        `json:"percent"`
	StartsAt    time.Time  `json:"starts_at"`
	EndsAt      time.Time  `json:"ends_at"`
	Holiday     string     `json:"holiday,omitempty"`
	Manual      bool       `json:"manual"`
	CancelledAt *time.Time `json:"cancelled_at,omitempty"`
	Status      string     `json:"status"`
}

// AdminOverview é o corpo do GET /api/admin/xp-events.
type AdminOverview struct {
	Active      *AdminEvent  `json:"active"`
	Upcoming    []AdminEvent `json:"upcoming"`
	NextHoliday *AdminEvent  `json:"next_holiday"`
	History     []AdminEvent `json:"history"`
}

// ScheduleInput: dados para disparar agora (StartsAt nil) ou agendar evento manual.
type ScheduleInput struct {
	Kind     Kind
	Title    string
	Percent  int
	StartsAt *time.Time
	Duration time.Duration
}

// RescheduleInput: novos dados de um evento futuro (manual ou sorteado).
type RescheduleInput struct {
	Kind     Kind
	Title    string
	Percent  int
	StartsAt time.Time
	Duration time.Duration
}

func newEvent(kind Kind, start, end time.Time) Event {
	return Event{Kind: kind, Percent: kind.percent(), StartsAt: start, EndsAt: end}
}

// toAdminEvent converte um evento interno para a visão do painel do time.
func toAdminEvent(e Event, now time.Time) AdminEvent {
	return AdminEvent{
		ID:          e.ID,
		Kind:        e.Kind,
		Title:       e.Title,
		Percent:     e.Percent,
		StartsAt:    e.StartsAt,
		EndsAt:      e.EndsAt,
		Holiday:     e.Holiday,
		Manual:      e.Manual,
		CancelledAt: e.CancelledAt,
		Status:      eventStatus(e, now),
	}
}

func eventStatus(e Event, now time.Time) string {
	switch {
	case e.CancelledAt != nil:
		return "cancelled"
	case e.activeAt(now):
		return "active"
	case e.StartsAt.After(now):
		return "scheduled"
	default:
		return "ended"
	}
}

// activeAt: o instante está dentro da janela (fim aberto).
func (e Event) activeAt(t time.Time) bool {
	return !t.Before(e.StartsAt) && t.Before(e.EndsAt)
}

// ActiveView é o corpo do GET e do WS `xp:event`: o evento ativo e o próximo
// (nil = nenhum). Só o próximo sai daqui, nunca a lista dos futuros.
type ActiveView struct {
	Active *Event `json:"active"`
	Next   *Event `json:"next"`
}
