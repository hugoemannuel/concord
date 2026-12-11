package rankprivacy

import (
	"context"
	"testing"
)

func TestColumnUsaOAliasDaConsulta(t *testing.T) {
	if got := Column("u"); got != "u.show_in_rankings" {
		t.Fatalf("got %q", got)
	}
}

func TestListenersChamaTodosNaOrdem(t *testing.T) {
	var got []int
	l := &Listeners{}
	l.Add(func(context.Context) { got = append(got, 1) })
	l.Add(func(context.Context) { got = append(got, 2) })
	l.Changed(context.Background())
	if len(got) != 2 || got[0] != 1 || got[1] != 2 {
		t.Fatalf("got %v", got)
	}
}

func TestListenersNilNaoQuebra(t *testing.T) {
	var l *Listeners
	l.Changed(context.Background())
}
