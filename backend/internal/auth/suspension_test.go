package auth

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/user"
)

func TestContaSuspensaContaComoSessaoEncerrada(t *testing.T) {
	if !errors.Is(ErrAccountSuspended, ErrSessionRevoked) {
		t.Fatal("ErrAccountSuspended precisa valer como ErrSessionRevoked (middleware, WS e refresh recusam)")
	}
}

func TestVersionCacheGuardaASuspensao(t *testing.T) {
	store := &fakeVersions{err: ErrAccountSuspended}
	c := NewVersionCache(store, time.Minute)
	for range 2 {
		if _, err := c.Current(context.Background(), "ana"); !errors.Is(err, ErrAccountSuspended) {
			t.Fatalf("Current = %v, quer ErrAccountSuspended", err)
		}
	}
	if store.calls != 1 {
		t.Fatalf("foi ao banco %d vezes, quer 1 (suspensa também fica em cache)", store.calls)
	}
}

func TestLoginDeContaSuspensaResponde403ComCodigo(t *testing.T) {
	h, _ := testHandler(&fakeLogins{user: &user.User{ID: "ana", PasswordHash: "x"}})
	h.compareHash = func(_, _ []byte) error { return nil }
	h.service = NewService(nil, []byte("segredo-de-teste-com-32-bytes-ok"))
	h.service.SetSessionVersions(NewVersionCache(&fakeVersions{err: ErrAccountSuspended}, time.Minute))

	w := postLogin(loginRouter(h), "10.0.0.1", `{"login":"ana","password":"certa"}`)
	if w.Code != http.StatusForbidden {
		t.Fatalf("status = %d, quer 403 (%s)", w.Code, w.Body.String())
	}
	if !strings.Contains(w.Body.String(), `"code":"account_suspended"`) {
		t.Fatalf("corpo = %s, quer o code account_suspended", w.Body.String())
	}
}

func TestSuspendedErr(t *testing.T) {
	banco := errors.New("banco caiu")
	tests := []struct {
		name      string
		err       error
		suspended bool
		want      error
	}{
		{"normal", nil, false, nil},
		{"suspensa", nil, true, ErrAccountSuspended},
		{"erro do banco passa", banco, false, banco},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := suspendedErr(tt.err, tt.suspended); got != tt.want {
				t.Fatalf("suspendedErr = %v, quer %v", got, tt.want)
			}
		})
	}
}
