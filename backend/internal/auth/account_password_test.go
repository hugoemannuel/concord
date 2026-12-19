package auth

import (
	"context"
	"errors"
	"net/http"
	"testing"
)

type fakeReplacer struct {
	userID, hash string
	err          error
}

func (f *fakeReplacer) Replace(_ context.Context, userID, hash string) error {
	f.userID, f.hash = userID, hash
	return f.err
}

// newPasswordEnv: o handler com a troca de senha ligada; o hash de teste é
// "hash:<senha>".
func newPasswordEnv() (*accountEnv, *fakeReplacer) {
	e, rep := newAccountEnv(), &fakeReplacer{}
	e.h.WithPasswords(rep)
	e.h.hashPassword = func(p []byte) ([]byte, error) { return append([]byte("hash:"), p...), nil }
	return e, rep
}

func TestChangePasswordHandler(t *testing.T) {
	tests := []struct {
		name   string
		body   string
		status int
		saved  string
	}{
		{"troca com a senha atual certa", `{"password":"senha-certa","new_password":"nova-senha-1"}`, http.StatusOK, "hash:nova-senha-1"},
		{"senha atual errada", `{"password":"errada","new_password":"nova-senha-1"}`, http.StatusForbidden, ""},
		{"senha nova curta", `{"password":"senha-certa","new_password":"curta"}`, http.StatusBadRequest, ""},
		{"senha nova igual à atual", `{"password":"senha-certa","new_password":"senha-certa"}`, http.StatusBadRequest, ""},
		{"corpo torto", `{`, http.StatusBadRequest, ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			e, rep := newPasswordEnv()
			w := e.put(e.h.ChangePassword, tt.body, "u1")
			if w.Code != tt.status {
				t.Fatalf("status = %d, quer %d (%s)", w.Code, tt.status, w.Body.String())
			}
			if rep.hash != tt.saved {
				t.Fatalf("hash gravado = %q, quer %q", rep.hash, tt.saved)
			}
			if tt.saved != "" && rep.userID != "u1" {
				t.Fatalf("conta = %q", rep.userID)
			}
		})
	}
}

func TestChangePasswordSemLoginOuSemServico(t *testing.T) {
	e, _ := newPasswordEnv()
	if w := e.put(e.h.ChangePassword, `{"password":"senha-certa","new_password":"nova-senha-1"}`, ""); w.Code == http.StatusOK {
		t.Fatalf("sem login trocou a senha: %d", w.Code)
	}
	off := newAccountEnv()
	if w := off.put(off.h.ChangePassword, `{"password":"senha-certa","new_password":"nova-senha-1"}`, "u1"); w.Code != http.StatusNotFound {
		t.Fatalf("sem o serviço ligado: %d, quer 404", w.Code)
	}
}

func TestChangePasswordFalhaAoGravar(t *testing.T) {
	e, rep := newPasswordEnv()
	rep.err = errors.New("banco fora")
	if w := e.put(e.h.ChangePassword, `{"password":"senha-certa","new_password":"nova-senha-1"}`, "u1"); w.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d", w.Code)
	}
	e2, _ := newPasswordEnv()
	e2.h.hashPassword = func([]byte) ([]byte, error) { return nil, errors.New("bcrypt") }
	if w := e2.put(e2.h.ChangePassword, `{"password":"senha-certa","new_password":"nova-senha-1"}`, "u1"); w.Code != http.StatusInternalServerError {
		t.Fatalf("hash falhou: status = %d", w.Code)
	}
}
