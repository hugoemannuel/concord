package mcp

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"
)

func TestFilaPorPessoaEGeral(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		l := newLane(3, 2)
		var ana, all, peakAna, peakAll atomic.Int32
		note := func(now, peak *atomic.Int32) {
			if n := now.Add(1); n > peak.Load() {
				peak.Store(n)
			}
		}
		var wg sync.WaitGroup
		for i := range 12 {
			who := []string{"ana", "bia", "caio"}[i%3]
			wg.Go(func() {
				release, err := l.enter(t.Context(), who)
				if err != nil {
					t.Errorf("%s: %v", who, err)
					return
				}
				note(&all, &peakAll)
				if who == "ana" {
					note(&ana, &peakAna)
					defer ana.Add(-1)
				}
				time.Sleep(time.Second)
				all.Add(-1)
				release()
			})
		}
		wg.Wait()
		if peakAll.Load() > 3 || peakAna.Load() > 2 {
			t.Errorf("ao mesmo tempo: %d no total, %d da ana", peakAll.Load(), peakAna.Load())
		}
		if len(l.people) != 0 {
			t.Errorf("sobraram %d pessoas na fila", len(l.people))
		}
	})
}

// Quem espera demais desiste, sem gastar a vaga nem deixar rastro.
func TestFilaCheiaDesiste(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		l := newLane(1, 1)
		release, err := l.enter(t.Context(), "ana")
		if err != nil {
			t.Fatal(err)
		}
		for _, who := range []string{"ana", "bia"} {
			if _, err := l.enter(t.Context(), who); !errors.Is(err, errBusy) {
				t.Errorf("%s = %v", who, err)
			}
		}
		release()
		again, err := l.enter(t.Context(), "bia")
		if err != nil {
			t.Fatalf("depois de liberar: %v", err)
		}
		again()
		if len(l.people) != 0 || len(l.all) != 0 {
			t.Error("a fila não ficou limpa")
		}
	})
}

// A pessoa desligou a IA com a ferramenta no meio: o próximo pedido não sai.
func TestDesligadaNoMeio(t *testing.T) {
	h := newHarness(t)
	tokens := h.server.resolver.(fakeTokens)
	first := true
	h.server.resolver = resolverFunc(func(ctx context.Context, token string) (credentialOf, error) {
		if first {
			first = false
			return tokens.Resolve(ctx, token)
		}
		return tokens.Resolve(ctx, "sp_desligado")
	})
	status, _, body := h.post(legacy("sp_tudo", "tools/call", `{"name":"listar_servidores"}`))
	expect(t, "desligada", status, 200, body, `"isError":true`, "desligou o seu acesso")
}
