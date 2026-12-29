package friendship

import (
	"context"
	"errors"
	"testing"

	"gin-quickstart/backend/internal/user"
)

// fakeAdmin: "adm" é a conta dona do servidor oficial; wrote diz quem já escreveu para ela.
type fakeAdmin struct {
	wrote map[string]bool
	err   error
}

func (f fakeAdmin) IsOwner(_ context.Context, userID string) (bool, error) {
	return userID == "adm", f.err
}

func (f fakeAdmin) WroteToOwner(_ context.Context, ownerID, userID string) (bool, error) {
	return ownerID == "adm" && f.wrote[userID], f.err
}

func setupAdmin() (*Service, *fakeStore, fakeAdmin, fakeUsers) {
	s, st, users, _ := setup()
	// Ele não aceita mensagem de membros de servidores: mesmo assim, recebe.
	users["adm"] = &user.User{ID: "adm", Username: "admin"}
	users["a"].AllowServerDMs = false
	admin := fakeAdmin{wrote: map[string]bool{}}
	s.SetServers(fakeServers{}, nil)
	s.SetAdmin(admin)
	return s, st, admin, users
}

func TestQualquerPessoaEscreveParaOAdmin(t *testing.T) {
	ctx := context.Background()
	s, st, admin, _ := setupAdmin()

	if err := s.CanDirectMessage(ctx, "a", "adm"); err != nil {
		t.Errorf("estranha escrevendo para o admin: %v", err)
	}
	if err := s.CanDirectMessage(ctx, "adm", "a"); !errors.Is(err, ErrCannotMessage) {
		t.Errorf("o admin não puxa conversa com quem não escreveu: %v", err)
	}
	admin.wrote["a"] = true
	if err := s.CanDirectMessage(ctx, "adm", "a"); err != nil {
		t.Errorf("o admin respondendo: %v", err)
	}
	if err := s.CanDirectMessage(ctx, "a", "b"); !errors.Is(err, ErrCannotMessage) {
		t.Errorf("entre duas estranhas nada muda: %v", err)
	}

	st.blocks[[2]string{"adm", "a"}] = true
	for _, pair := range [][2]string{{"a", "adm"}, {"adm", "a"}} {
		if err := s.CanDirectMessage(ctx, pair[0], pair[1]); !errors.Is(err, ErrBlocked) {
			t.Errorf("bloqueio vale para o admin (%v): %v", pair, err)
		}
	}
}

// A conversa aberta é de gente: um bot (até de quem o admin bloqueou) segue a regra de sempre.
func TestBotNaoEscreveParaOAdmin(t *testing.T) {
	ctx := context.Background()
	s, _, admin, users := setupAdmin()
	users["a"].IsBot = true
	if err := s.CanDirectMessage(ctx, "a", "adm"); !errors.Is(err, ErrCannotMessage) {
		t.Errorf("bot escrevendo para o admin: %v", err)
	}
	admin.wrote["a"] = true
	if err := s.CanDirectMessage(ctx, "adm", "a"); !errors.Is(err, ErrCannotMessage) {
		t.Errorf("o admin escrevendo para um bot: %v", err)
	}
}

// Só a mensagem é livre: ligar para o admin e convidá-lo para uma call seguem a regra de sempre.
func TestEstranhoNaoLigaParaOAdmin(t *testing.T) {
	ctx := context.Background()
	s, st, _, _ := setupAdmin()

	if err := s.CanInviteToCall(ctx, "a", "adm"); !errors.Is(err, ErrCannotMessage) {
		t.Errorf("convite de call para o admin: %v", err)
	}
	if blocked, err := s.CallBlocked(ctx, "a", "adm"); err != nil || !blocked {
		t.Errorf("ligação de estranha para o admin = %v, %v", blocked, err)
	}
	for _, pair := range [][2]string{{"adm", "a"}, {"a", "b"}} {
		if blocked, err := s.CallBlocked(ctx, pair[0], pair[1]); err != nil || blocked {
			t.Errorf("ligação %v = %v, %v; nada muda", pair, blocked, err)
		}
	}
	st.rows[[2]string{"a", "adm"}] = &Friendship{RequesterID: "a", AddresseeID: "adm", Status: "accepted"}
	if blocked, err := s.CallBlocked(ctx, "a", "adm"); err != nil || blocked {
		t.Errorf("amiga ligando para o admin = %v, %v", blocked, err)
	}
	st.blocks[[2]string{"b", "a"}] = true
	if blocked, err := s.CallBlocked(ctx, "a", "b"); err != nil || !blocked {
		t.Errorf("ligação bloqueada = %v, %v", blocked, err)
	}
}

func TestSemSaberQuemEOAdminValeARegraDeSempre(t *testing.T) {
	ctx := context.Background()
	s, _, _, _ := setupAdmin()
	s.SetAdmin(fakeAdmin{err: errors.New("banco fora")})
	if err := s.CanDirectMessage(ctx, "a", "adm"); !errors.Is(err, ErrCannotMessage) {
		t.Errorf("com o banco fora: %v", err)
	}
	if _, err := s.CallBlocked(ctx, "a", "adm"); err == nil {
		t.Error("a falha da consulta sumiu")
	}
	s.SetAdmin(nil) // servidor próprio, sem servidor oficial ligado
	if err := s.CanDirectMessage(ctx, "a", "adm"); !errors.Is(err, ErrCannotMessage) {
		t.Errorf("sem admin: %v", err)
	}
	if blocked, err := s.CallBlocked(ctx, "a", "adm"); err != nil || blocked {
		t.Errorf("sem admin = %v, %v", blocked, err)
	}
}
