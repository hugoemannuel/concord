package main

import (
	"context"
	"errors"
	"slices"
	"testing"
)

func TestGravacoesDoDesligamentoRodamTodas(t *testing.T) {
	var ran []string
	a := &app{}
	a.onExit("api", func(context.Context) error { ran = append(ran, "api"); return errors.New("banco fora") })
	a.onExit("apm", func(ctx context.Context) error {
		if _, limited := ctx.Deadline(); !limited {
			t.Error("a gravação do desligamento precisa de prazo")
		}
		ran = append(ran, "apm")
		return nil
	})
	a.writeFinals()
	if !slices.Equal(ran, []string{"api", "apm"}) {
		t.Errorf("rodaram %v, quer as duas mesmo com erro na primeira", ran)
	}
}
