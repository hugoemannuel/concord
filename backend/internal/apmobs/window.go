package apmobs

import (
	"errors"
	"time"
)

// ErrInvalidRange indica período ou trecho inválido.
var ErrInvalidRange = errors.New("período inválido")

// RangeSpec é um atalho de período do painel.
type RangeSpec struct {
	Key   string
	Label string
	Span  time.Duration
}

const defaultRange = "6h"

// rangeSpecs em ordem crescente (ParseWindow usa a ordem).
var rangeSpecs = []RangeSpec{
	{Key: "5m", Label: "Últimos 5 minutos", Span: 5 * time.Minute},
	{Key: "30m", Label: "Últimos 30 minutos", Span: 30 * time.Minute},
	{Key: "6h", Label: "Últimas 6 horas", Span: 6 * time.Hour},
	{Key: "24h", Label: "Últimas 24 horas", Span: 24 * time.Hour},
	{Key: "3d", Label: "Últimos 3 dias", Span: 3 * 24 * time.Hour},
	{Key: "7d", Label: "Últimos 7 dias", Span: 7 * 24 * time.Hour},
	{Key: "14d", Label: "Últimos 14 dias", Span: retentionAge},
}

// bucketSteps: o tamanho de cada ponto dos gráficos, pelo tamanho do intervalo
// (de 5 a uns 170 pontos na tela).
var bucketSteps = []struct{ upTo, bucket time.Duration }{
	{time.Hour, time.Minute},
	{12 * time.Hour, 5 * time.Minute},
	{36 * time.Hour, 15 * time.Minute},
	{4 * 24 * time.Hour, 30 * time.Minute},
	{8 * 24 * time.Hour, time.Hour},
}

const widestBucket = 2 * time.Hour

func bucketFor(span time.Duration) time.Duration {
	for _, s := range bucketSteps {
		if span <= s.upTo {
			return s.bucket
		}
	}
	return widestBucket
}

// ParseRange devolve o RangeSpec correspondente (padrão: 6h).
func ParseRange(raw string) (RangeSpec, error) {
	if raw == "" {
		raw = defaultRange
	}
	for _, spec := range rangeSpecs {
		if spec.Key == raw {
			return spec, nil
		}
	}
	return RangeSpec{}, ErrInvalidRange
}

// Window é o que a tela pediu: o período inteiro (a linha do tempo de cima) e o
// trecho que os números mostram, [From, To). Sem zoom, os dois são iguais.
type Window struct {
	Spec       RangeSpec
	From, To   time.Time
	PeriodFrom time.Time
	PeriodTo   time.Time
	Zoomed     bool
}

// Span é o tamanho do trecho.
func (w Window) Span() time.Duration { return w.To.Sub(w.From) }

// Bucket é o tamanho de cada ponto dos gráficos do trecho.
func (w Window) Bucket() time.Duration { return bucketFor(w.Span()) }

// Previous é o intervalo de mesmo tamanho logo antes do trecho.
func (w Window) Previous() Window {
	from := w.From.Add(-w.Span())
	return Window{Spec: w.Spec, From: from, To: w.From, PeriodFrom: from, PeriodTo: w.From}
}

// ParseWindow lê o período e, se vier, o trecho escolhido (RFC 3339).
func ParseWindow(rawRange, rawFrom, rawTo string, now time.Time) (Window, error) {
	spec, err := ParseRange(rawRange)
	if err != nil {
		return Window{}, err
	}
	rolling := Window{Spec: spec, From: now.Add(-spec.Span), To: now, PeriodFrom: now.Add(-spec.Span), PeriodTo: now}
	if rawFrom == "" && rawTo == "" {
		return rolling, nil
	}
	from, to, err := parseZoom(rawFrom, rawTo, now)
	if err != nil {
		return Window{}, err
	}
	return zoomWindow(rolling, from, to), nil
}

func parseZoom(rawFrom, rawTo string, now time.Time) (from, to time.Time, err error) {
	from, errFrom := time.Parse(time.RFC3339, rawFrom)
	to, errTo := time.Parse(time.RFC3339, rawTo)
	if errFrom != nil || errTo != nil {
		return from, to, ErrInvalidRange
	}
	if to.After(now) {
		to = now
	}
	if span := to.Sub(from); span < time.Minute || span > retentionAge {
		return from, to, ErrInvalidRange
	}
	return from, to, nil
}

// zoomWindow: enquanto o trecho cabe no período que termina agora, a linha do
// tempo de cima é ele. Link antigo (o trecho já saiu do período) ou trecho
// maior que o período: a linha do tempo se ajusta em volta do trecho.
func zoomWindow(rolling Window, from, to time.Time) Window {
	w := Window{Spec: rolling.Spec, From: from, To: to, PeriodFrom: rolling.PeriodFrom, PeriodTo: rolling.PeriodTo, Zoomed: true}
	for _, spec := range rangeSpecs {
		if w.Spec.Span < w.Span() && spec.Span >= w.Span() {
			w.Spec = spec
		}
	}
	fits := !from.Before(rolling.PeriodFrom.Add(-bucketFor(w.Spec.Span)))
	if fits && w.Spec == rolling.Spec {
		return w
	}
	middle := from.Add(w.Span() / 2)
	w.PeriodTo = middle.Add(w.Spec.Span / 2)
	if w.PeriodTo.After(rolling.PeriodTo) {
		w.PeriodTo = rolling.PeriodTo
	}
	w.PeriodFrom = w.PeriodTo.Add(-w.Spec.Span)
	return w
}
