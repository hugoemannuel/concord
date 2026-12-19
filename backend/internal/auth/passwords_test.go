package auth

import (
	"context"
	"errors"
	"testing"

	"golang.org/x/crypto/bcrypt"
)

// fakeProvisional: quem grava a senha e quem derruba as sessões.
type fakeProvisional struct {
	hash    string
	calls   []string
	setErr  error
	sessErr error
}

func (f *fakeProvisional) SetPassword(_ context.Context, id, hash string) error {
	f.calls = append(f.calls, "senha:"+id)
	f.hash = hash
	return f.setErr
}

func (f *fakeProvisional) RevokeAllSessions(_ context.Context, id string) error {
	f.calls = append(f.calls, "sessoes:"+id)
	return f.sessErr
}

func TestSenhaProvisoriaGravaAhashEDerrubaAsSessoes(t *testing.T) {
	f := &fakeProvisional{}
	if err := NewPasswords(f, f).ResetPassword(context.Background(), "ana"); err != nil {
		t.Fatal(err)
	}
	if len(f.calls) != 2 || f.calls[0] != "senha:ana" || f.calls[1] != "sessoes:ana" {
		t.Fatalf("chamadas = %v", f.calls)
	}
	// Grava o hash, nunca a senha: e ele confere com a senha provisória.
	if f.hash == ProvisionalPassword || bcrypt.CompareHashAndPassword([]byte(f.hash), []byte(ProvisionalPassword)) != nil {
		t.Fatalf("hash gravado não é o da senha provisória")
	}
}

func TestSenhaProvisoriaQueNaoGravaNaoDerrubaNinguem(t *testing.T) {
	boom := errors.New("banco fora")
	f := &fakeProvisional{setErr: boom}
	if err := NewPasswords(f, f).ResetPassword(context.Background(), "ana"); !errors.Is(err, boom) {
		t.Fatalf("err = %v", err)
	}
	if len(f.calls) != 1 {
		t.Fatalf("derrubou sessões sem trocar a senha: %v", f.calls)
	}
}

func TestSenhaProvisoriaAvisaSeAsSessoesNaoCairam(t *testing.T) {
	boom := errors.New("banco fora")
	f := &fakeProvisional{sessErr: boom}
	if err := NewPasswords(f, f).ResetPassword(context.Background(), "ana"); !errors.Is(err, boom) {
		t.Fatalf("err = %v", err)
	}
}

func TestTrocarSenhaGravaOHashDadoEDerrubaAsSessoes(t *testing.T) {
	f := &fakeProvisional{}
	if err := NewPasswords(f, f).Replace(context.Background(), "ana", "hash-novo"); err != nil {
		t.Fatal(err)
	}
	if f.hash != "hash-novo" || len(f.calls) != 2 || f.calls[1] != "sessoes:ana" {
		t.Fatalf("hash = %q, chamadas = %v", f.hash, f.calls)
	}
}
