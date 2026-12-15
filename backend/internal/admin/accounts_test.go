package admin

import (
	"context"
	"errors"
	"testing"
)

func TestDetalheJuntaOnlineTimeEBadges(t *testing.T) {
	repo := &fakeAccounts{detail: UserDetail{Person: Person{ID: "ana"}}}
	a := NewAccounts(repo, fakeLive{online: map[string]bool{"ana": true}}, NewTeam([]string{"ana"}),
		func(c string, tier int) string { return "nome de " + c })
	d, err := a.Detail(context.Background(), "ana")
	if err != nil {
		t.Fatal(err)
	}
	if !d.Online || !d.Team || d.ServersTotal != 7 || d.Badges[0].Name != "nome de criador" {
		t.Fatalf("detalhe = %+v", d)
	}
}

func TestDetalheDeContaQueNaoExiste(t *testing.T) {
	a := NewAccounts(&fakeAccounts{err: ErrNotFound}, fakeLive{}, NewTeam(nil), nil)
	if _, err := a.Detail(context.Background(), "x"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("err = %v", err)
	}
}

func TestBuscaMarcaQuemEDoTime(t *testing.T) {
	a := NewAccounts(&fakeAccounts{}, fakeLive{}, NewTeam([]string{"eu"}), nil)
	page, err := a.Search(context.Background(), "bia", 1)
	if err != nil || !page.HasMore || !page.Users[0].Team || page.Users[1].Team || page.Users[1].ID != "%bia%" {
		t.Fatalf("page = %+v, %v", page, err)
	}
	if _, err := NewAccounts(&fakeAccounts{err: errBanco}, fakeLive{}, NewTeam(nil), nil).Search(context.Background(), "", 1); err == nil {
		t.Fatal("erro do banco sumiu")
	}
}
