package guest

import (
	"context"
	"errors"
	"testing"
	"time"

	"gin-quickstart/backend/internal/permission"
)

// O canal virou 18+: nada do convite de visitante vale nele.
func TestCanal18NaoAceitaVisitante(t *testing.T) {
	ctx := context.Background()
	w := newWorld()
	inv := w.invite()
	if _, err := w.svc.JoinWithAccount(ctx, inv.Token, "visita"); err != nil {
		t.Fatal(err)
	}
	if _, ok := w.svc.GuestChannelPerms(ctx, "sala", "visita"); !ok {
		t.Fatal("antes de virar 18+ a visita entrava")
	}

	w.snap.WithAgeRestricted("sala")
	if perms, ok := w.svc.GuestChannelPerms(ctx, "sala", "visita"); ok || perms != 0 {
		t.Errorf("a visita ainda tem %b no canal 18+", perms)
	}
	if _, err := w.svc.JoinAsGuest(ctx, inv.Token, "Maria"); !errors.Is(err, ErrAgeRestricted) {
		t.Errorf("entrar pelo link: %v", err)
	}
	if _, err := w.svc.CreateInvite(ctx, "mod", CreateInput{ChannelID: "sala", Duration: "2h"}); !errors.Is(err, ErrAgeRestricted) {
		t.Errorf("gerar link: %v", err)
	}
	// Quem gerencia continua vendo e revogando os links de antes.
	if _, err := w.svc.ListInvites(ctx, "mod", "sala"); err != nil {
		t.Errorf("listar: %v", err)
	}
}

func TestModeradorNaoMoveVisitanteParaCanal18(t *testing.T) {
	ctx := context.Background()
	w := newWorld()
	if _, err := w.svc.JoinWithAccount(ctx, w.invite().Token, "visita"); err != nil {
		t.Fatal(err)
	}
	w.snap.WithAgeRestricted("outra")
	if w.svc.MoveGuest(ctx, "visita", "srv", "outra") {
		t.Fatal("a visita foi para o canal 18+")
	}
	if _, ok := w.svc.GuestChannelPerms(ctx, "sala", "visita"); !ok {
		t.Fatal("o acesso à sala de antes devia continuar")
	}
}

func TestSemPermissoesOVisitanteNaoEntra(t *testing.T) {
	w := newWorld()
	w.svc.perms = permission.NewService(&permission.StaticStore{})
	if !w.svc.ageRestricted(context.Background(), "srv", "sala") {
		t.Fatal("sem saber se é 18+, falha fechada")
	}
}

// O acesso dado pelo sistema (Salinhas em Jogo) segue a mesma regra.
func TestSistemaNaoDaAcessoACanal18(t *testing.T) {
	w := newWorld()
	w.snap.WithAgeRestricted("sala")
	_, err := w.svc.IssuePass(context.Background(), IssueInput{ServerID: "srv", ChannelID: "sala", UserID: "visita", IssuedBy: "mod", ExpiresAt: w.now.Add(time.Hour)})
	if !errors.Is(err, ErrAgeRestricted) || len(w.store.passes) != 0 {
		t.Fatalf("err = %v, acessos = %d", err, len(w.store.passes))
	}
}
