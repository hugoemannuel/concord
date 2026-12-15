package dota

import (
	"context"
	"errors"
	"fmt"
	"testing"

	"gin-quickstart/backend/internal/platform/opendota"
)

func newTestService() (*Service, *fakeStore, *fakeAPI) {
	st, api := newFakeStore(), newFakeAPI()
	api.players[86745912] = opendota.Player{AccountID: 86745912, Name: "Tenacious"}
	return NewService(st, api), st, api
}

func TestParseID(t *testing.T) {
	cases := map[string]int64{
		"86745912":           86745912,
		" 86745912 ":         86745912,
		"76561198047011640":  86745912,
		"4294967295":         4294967295,
		"76561197960265729":  1,
		"0":                  0,
		"-5":                 0,
		"abc":                0,
		"4294967296":         0,
		"76561197960265728":  0,
		"765611980470116400": 0,
		"86 745 912":         0,
		"":                   0,
		"76561202255233024":  0,
	}
	for raw, want := range cases {
		got, err := ParseID(raw)
		if got != want || (want == 0) != errors.Is(err, ErrInvalidID) {
			t.Errorf("%q = %d, %v; quer %d", raw, got, err, want)
		}
	}
}

func TestLinkConfereNaOpenDotaEGrava(t *testing.T) {
	s, st, _ := newTestService()
	ctx := context.Background()
	v, err := s.Link(ctx, "u1", LinkInput{ID: "76561198047011640"})
	if err != nil || !v.Enabled || !v.Linked || v.AccountID != 86745912 || v.Name != "Tenacious" {
		t.Fatalf("vinculou = %+v, %v", v, err)
	}
	if a := st.accounts["u1"]; a.AccountID != 86745912 || a.Name != "Tenacious" {
		t.Fatalf("gravou = %+v", a)
	}
	if v, err := s.View(ctx, "u1"); err != nil || !v.Linked || v.AccountID != 86745912 {
		t.Fatalf("view = %+v, %v", v, err)
	}
	if v, err := s.Unlink(ctx, "u1"); err != nil || v.Linked || len(st.accounts) != 0 {
		t.Fatalf("desvinculou = %+v, %v", v, err)
	}
}

func TestLinkErros(t *testing.T) {
	s, _, api := newTestService()
	ctx := context.Background()
	if _, err := s.Link(ctx, "u1", LinkInput{ID: "nome"}); !errors.Is(err, ErrInvalidID) {
		t.Fatalf("id inválido: %v", err)
	}
	if _, err := s.Link(ctx, "u1", LinkInput{ID: "123"}); !errors.Is(err, ErrDotaNotFound) {
		t.Fatalf("sem perfil: %v", err)
	}
	cases := map[error]error{
		&opendota.RateLimitError{RetryAfter: 5}:       ErrRateLimited,
		fmt.Errorf("x: %w", opendota.ErrUnauthorized): ErrDisabled,
		fmt.Errorf("x: %w", opendota.ErrUnavailable):  ErrUnavailable,
		context.DeadlineExceeded:                      ErrUnavailable,
		errors.New("outra coisa"):                     nil,
	}
	for apiErr, want := range cases {
		api.err = apiErr
		_, err := s.Link(ctx, "u1", LinkInput{ID: "86745912"})
		if err == nil || (want != nil && !errors.Is(err, want)) {
			t.Fatalf("%v: %v", apiErr, err)
		}
	}
}

// Desligado (sem OPENDOTA_LIGADO=1): a seção some, não vincula; a conta já
// gravada ainda pode ser apagada.
func TestDesligado(t *testing.T) {
	st := newFakeStore()
	st.accounts["u1"] = Account{UserID: "u1", AccountID: 1, Name: "x"}
	s := NewService(st, nil)
	ctx := context.Background()
	if v, err := s.View(ctx, "u1"); err != nil || v.Enabled || !v.Linked {
		t.Fatalf("view = %+v, %v", v, err)
	}
	if _, err := s.Link(ctx, "u1", LinkInput{ID: "86745912"}); !errors.Is(err, ErrDisabled) {
		t.Fatalf("vincular desligado: %v", err)
	}
	if _, err := s.Unlink(ctx, "u1"); err != nil || len(st.accounts) != 0 {
		t.Fatalf("desvincular: %v", err)
	}
	if got, err := s.Linked(ctx, []string{"u1"}); err != nil || got != nil {
		t.Fatalf("linked desligado = %v, %v", got, err)
	}
}

// Prévia do time: fora dela, desligado e sem conta.
func TestPrevia(t *testing.T) {
	s, st, _ := newTestService()
	s = s.WithVisible(func(id string) bool { return id == "u1" })
	st.accounts["u2"] = Account{UserID: "u2", AccountID: 2, Name: "b"}
	ctx := context.Background()
	if v, err := s.View(ctx, "u2"); err != nil || v.Enabled || v.Linked {
		t.Fatalf("fora do time = %+v, %v", v, err)
	}
	if _, err := s.Link(ctx, "u2", LinkInput{ID: "86745912"}); !errors.Is(err, ErrDisabled) {
		t.Fatalf("vincular fora do time: %v", err)
	}
	if _, err := s.Unlink(ctx, "u2"); !errors.Is(err, ErrDisabled) || len(st.accounts) != 1 {
		t.Fatalf("desvincular fora do time: %v", err)
	}
	if v, err := s.Link(ctx, "u1", LinkInput{ID: "86745912"}); err != nil || !v.Linked {
		t.Fatalf("time = %+v, %v", v, err)
	}
}

func TestViewErroDoBanco(t *testing.T) {
	s, st, _ := newTestService()
	st.err = errors.New("banco fora")
	if _, err := s.View(context.Background(), "u1"); err == nil {
		t.Fatal("erro sumiu")
	}
	if _, err := s.Link(context.Background(), "u1", LinkInput{ID: "86745912"}); err == nil {
		t.Fatal("erro ao gravar sumiu")
	}
}
