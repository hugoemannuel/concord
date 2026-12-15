package cs2

import (
	"context"
	"errors"
	"fmt"
	"testing"

	"gin-quickstart/backend/internal/platform/faceit"
)

func newTestService() (*Service, *fakeStore, *fakeAPI) {
	st, api := newFakeStore(), newFakeAPI()
	api.players["s1mple"] = faceit.Player{ID: "p-1", Nickname: "s1mple"}
	return NewService(st, api), st, api
}

func TestParseNickname(t *testing.T) {
	ok := map[string]string{"s1mple": "s1mple", "  Fal-k_N  ": "Fal-k_N", "ab": "ab"}
	for raw, want := range ok {
		if got, err := ParseNickname(raw); err != nil || got != want {
			t.Errorf("%q = %q, %v", raw, got, err)
		}
	}
	for _, raw := range []string{"", "a", "com espaço", "abc\x00", "a/b", "x?y", "#tag", fmt.Sprintf("%033d", 1)} {
		if _, err := ParseNickname(raw); !errors.Is(err, ErrInvalidNickname) {
			t.Errorf("%q aceito", raw)
		}
	}
}

func TestLinkConfereNaFaceitEGrava(t *testing.T) {
	s, st, _ := newTestService()
	ctx := context.Background()
	v, err := s.Link(ctx, "u1", LinkInput{Nickname: " s1mple "})
	if err != nil || !v.Enabled || !v.Linked || v.Nickname != "s1mple" {
		t.Fatalf("vinculou = %+v, %v", v, err)
	}
	if a := st.accounts["u1"]; a.PlayerID != "p-1" || a.Nickname != "s1mple" {
		t.Fatalf("gravou = %+v", a)
	}
	if v, err := s.Unlink(ctx, "u1"); err != nil || v.Linked || len(st.accounts) != 0 {
		t.Fatalf("desvinculou = %+v, %v", v, err)
	}
}

func TestLinkErros(t *testing.T) {
	s, _, api := newTestService()
	ctx := context.Background()
	if _, err := s.Link(ctx, "u1", LinkInput{Nickname: "a b"}); !errors.Is(err, ErrInvalidNickname) {
		t.Fatalf("nickname inválido: %v", err)
	}
	if _, err := s.Link(ctx, "u1", LinkInput{Nickname: "ninguem"}); !errors.Is(err, ErrFaceitNotFound) {
		t.Fatalf("sem jogador: %v", err)
	}
	cases := map[error]error{
		&faceit.RateLimitError{RetryAfter: 5}:       ErrRateLimited,
		fmt.Errorf("x: %w", faceit.ErrUnauthorized): ErrDisabled,
		fmt.Errorf("x: %w", faceit.ErrUnavailable):  ErrUnavailable,
		context.DeadlineExceeded:                    ErrUnavailable,
		errors.New("outra coisa"):                   nil,
	}
	for apiErr, want := range cases {
		api.err = apiErr
		_, err := s.Link(ctx, "u1", LinkInput{Nickname: "s1mple"})
		if err == nil || (want != nil && !errors.Is(err, want)) {
			t.Fatalf("%v: %v", apiErr, err)
		}
	}
}

// Sem FACEIT_API_KEY: desligado; a conta gravada ainda pode ser apagada.
func TestDesligado(t *testing.T) {
	st := newFakeStore()
	st.accounts["u1"] = Account{UserID: "u1", Nickname: "x", PlayerID: "p"}
	s := NewService(st, nil)
	ctx := context.Background()
	if v, err := s.View(ctx, "u1"); err != nil || v.Enabled || !v.Linked {
		t.Fatalf("view = %+v, %v", v, err)
	}
	if _, err := s.Link(ctx, "u1", LinkInput{Nickname: "s1mple"}); !errors.Is(err, ErrDisabled) {
		t.Fatalf("vincular desligado: %v", err)
	}
	if got, err := s.Linked(ctx, []string{"u1"}); err != nil || got != nil {
		t.Fatalf("linked desligado = %v, %v", got, err)
	}
	if _, err := s.Unlink(ctx, "u1"); err != nil || len(st.accounts) != 0 {
		t.Fatalf("desvincular: %v", err)
	}
}

func TestPrevia(t *testing.T) {
	s, st, _ := newTestService()
	s = s.WithVisible(func(id string) bool { return id == "u1" })
	st.accounts["u2"] = Account{UserID: "u2", Nickname: "b", PlayerID: "p-2"}
	ctx := context.Background()
	if v, err := s.View(ctx, "u2"); err != nil || v.Enabled || v.Linked {
		t.Fatalf("fora do time = %+v, %v", v, err)
	}
	if _, err := s.Link(ctx, "u2", LinkInput{Nickname: "s1mple"}); !errors.Is(err, ErrDisabled) {
		t.Fatalf("vincular fora do time: %v", err)
	}
	if _, err := s.Unlink(ctx, "u2"); !errors.Is(err, ErrDisabled) || len(st.accounts) != 1 {
		t.Fatalf("desvincular fora do time: %v", err)
	}
}

func TestErroDoBanco(t *testing.T) {
	s, st, _ := newTestService()
	st.err = errors.New("banco fora")
	if _, err := s.View(context.Background(), "u1"); err == nil {
		t.Fatal("erro sumiu")
	}
	if _, err := s.Link(context.Background(), "u1", LinkInput{Nickname: "s1mple"}); err == nil {
		t.Fatal("erro ao gravar sumiu")
	}
}
