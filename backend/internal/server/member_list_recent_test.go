package server

import (
	"context"
	"testing"
	"testing/synctest"
	"time"
)

// countedList devolve uma lista de size pessoas e conta as leituras no banco.
type countedList struct {
	size, reads int
	during      func()
}

func (c *countedList) load(context.Context, string) ([]ServerMember, error) {
	c.reads++
	if c.during != nil {
		c.during()
	}
	return make([]ServerMember, c.size), nil
}

func listTwice(t *testing.T, list *sharedMemberList, between func()) {
	t.Helper()
	for i := range 2 {
		if _, err := list.List(t.Context(), "s1"); err != nil {
			t.Fatal(err)
		}
		synctest.Wait()
		if i == 0 {
			between()
		}
	}
}

func TestListaDeMembrosGrandeValePorPoucosSegundos(t *testing.T) {
	cases := []struct {
		name    string
		size    int
		between func(*sharedMemberList)
		reads   int
	}{
		{"logo depois reaproveita", bigMemberList, func(*sharedMemberList) {}, 1},
		{"passado o prazo lê de novo", bigMemberList, func(*sharedMemberList) { time.Sleep(memberListFresh) }, 2},
		{"mudou o servidor lê de novo", bigMemberList, func(l *sharedMemberList) { l.forget("s1") }, 2},
		{"mudou outro servidor reaproveita", bigMemberList, func(l *sharedMemberList) { l.forget("s2") }, 1},
		{"servidor pequeno nunca guarda", bigMemberList - 1, func(*sharedMemberList) {}, 2},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				source := &countedList{size: tc.size}
				list := newSharedMemberList(source.load)
				listTwice(t, list, func() { tc.between(list) })
				if source.reads != tc.reads {
					t.Errorf("leituras = %d, quer %d", source.reads, tc.reads)
				}
			})
		})
	}
}

// Mudou no meio da leitura: ela pode ser de antes da mudança e não fica guardada.
func TestListaDeMembrosNaoGuardaLeituraDeAntesDaMudanca(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		source := &countedList{size: bigMemberList}
		list := newSharedMemberList(source.load)
		source.during = func() { list.forget("s1") }
		listTwice(t, list, func() {})
		if source.reads != 2 {
			t.Errorf("leituras = %d, quer 2", source.reads)
		}
	})
}
