package mcp

import (
	"context"
	"errors"
	"net/url"
	"strconv"
	"strings"
)

func itoa(n int) string { return strconv.Itoa(n) }

// steps junta vários pedidos numa ferramenta. Um que falha não desfaz os
// outros: a IA recebe o que deu certo e o que não deu.
type steps struct {
	done     []any
	problems []any
	first    error
}

func newSteps() *steps { return &steps{} }

// do roda um passo; devolve o resultado (nil se falhou).
func (s *steps) do(name string, run func() (any, error)) any {
	value, err := run()
	if err != nil {
		s.fail(name, err)
		return nil
	}
	s.done = append(s.done, name)
	return value
}

func (s *steps) fail(name string, err error) {
	if s.first == nil {
		s.first = err
	}
	message, _ := explain(name, err).blocks[0]["text"].(string)
	s.problems = append(s.problems, name+": "+message)
}

// err: nenhum passo deu certo.
func (s *steps) err() error {
	switch {
	case len(s.done) > 0:
		return nil
	case s.first != nil:
		return s.first
	}
	return errors.New("nada para mudar: mande pelo menos um campo além do id")
}

// with põe o que aconteceu junto do resultado.
func (s *steps) with(value any) any {
	out := args(obj(value)).plus("feito", s.done)
	if len(s.problems) > 0 {
		out["nao_deu"] = s.problems
	}
	return map[string]any(out)
}

// image troca ou tira uma imagem, se foi pedido.
func (s *steps) image(ctx context.Context, c *caller, a args, route, field, remove string, query url.Values) {
	label := strings.TrimSuffix(field, "_url")
	switch {
	case a.flag(remove):
		s.do("tirou "+label, func() (any, error) { return c.api(ctx, "DELETE "+route, a, nil, nil) })
	case a.has(field):
		s.do(label, func() (any, error) {
			img, err := c.image(ctx, a.str(field))
			if err != nil {
				return nil, err
			}
			return c.upload(ctx, "POST "+route, a, query, img, nil)
		})
	}
}
