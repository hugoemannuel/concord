package server

import (
	"context"
	"errors"
	"strconv"
	"sync/atomic"
	"testing"
	"testing/synctest"
)

// gatedList: uma lista cujo conteúdo é o número da leitura; cada leitura espera
// uma liberação.
type gatedList struct {
	reads   atomic.Int32
	release chan error
}

func (g *gatedList) load(context.Context, string) ([]ServerMember, error) {
	n := g.reads.Add(1)
	if err := <-g.release; err != nil {
		return nil, err
	}
	return []ServerMember{{UserID: strconv.Itoa(int(n))}}, nil
}

func (l *sharedMemberList) listInBackground(ctx context.Context) chan string {
	out := make(chan string, 1)
	go func() {
		members, err := l.List(ctx, "s1")
		if err != nil {
			out <- err.Error()
			return
		}
		out <- members[0].UserID
	}()
	return out
}

func TestListaDeMembrosDivideAProximaLeitura(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		source := &gatedList{release: make(chan error)}
		list := newSharedMemberList(source.load)

		first := list.listInBackground(t.Context())
		synctest.Wait()
		// Chegaram com a leitura 1 no banco: ela pode ser de antes de uma mudança.
		var late []chan string
		for range 30 {
			late = append(late, list.listInBackground(t.Context()))
		}
		synctest.Wait()
		source.release <- nil
		if got := <-first; got != "1" {
			t.Fatalf("o primeiro recebeu a leitura %s, quer a 1", got)
		}
		source.release <- nil
		for _, l := range late {
			if got := <-l; got != "2" {
				t.Fatalf("quem chegou no meio recebeu a leitura %s, quer a 2", got)
			}
		}
		synctest.Wait()
		if n := source.reads.Load(); n != 2 {
			t.Errorf("leituras = %d para 31 pedidos, quer 2", n)
		}
		if len(list.running) != 0 || len(list.next) != 0 {
			t.Error("a fila do servidor não foi esvaziada")
		}
	})
}

func TestListaDeMembrosSegueSemQuemDesistiu(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		source := &gatedList{release: make(chan error)}
		list := newSharedMemberList(source.load)
		ctx, cancel := context.WithCancel(t.Context())
		quitter := list.listInBackground(ctx)
		synctest.Wait()
		waiting := list.listInBackground(t.Context())
		synctest.Wait()

		cancel()
		if got := <-quitter; got != context.Canceled.Error() {
			t.Fatalf("quem desistiu recebeu %q", got)
		}
		source.release <- errors.New("banco fora")
		source.release <- nil
		if got := <-waiting; got != "2" {
			t.Errorf("quem ficou recebeu %q, quer a leitura 2 (o erro da 1 não é dele)", got)
		}
	})
}

func TestListaDeMembrosSobreviveAPanic(t *testing.T) {
	list := newSharedMemberList(func(context.Context, string) ([]ServerMember, error) { panic("linha estragada") })
	if _, err := list.List(t.Context(), "s1"); err == nil {
		t.Fatal("quer o erro do panic")
	}
}
