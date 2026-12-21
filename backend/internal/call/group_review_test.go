package call

import (
	"context"
	"errors"
	"net/http"
	"slices"
	"testing"
)

// slowSave roda fn no meio da gravação da entrada: é a janela entre ocupar o
// lugar na chamada e avisar o grupo.
func (r *groupRig) slowSave(fn func()) {
	r.s.addParticipant = func(context.Context, *CallParticipant) error {
		if f := fn; f != nil {
			fn = nil
			f()
		}
		return nil
	}
}

func TestGroupRejoin(t *testing.T) {
	ctx := context.Background()

	t.Run("volta a se registrar quem o servidor tirou pela queda", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		r.join(t, call.ID, "bia")
		_ = r.s.Leave(ctx, call.ID, "bia")
		if err := r.g.Rejoin(ctx, call.ID, "bia"); err != nil || !r.s.IsParticipant(call.ID, "bia") {
			t.Fatalf("err=%v", err)
		}
	})

	t.Run("não tira a pessoa da chamada em que ela está em outro aparelho", func(t *testing.T) {
		r := newGroupRig()
		first := r.start(t, "ana")
		r.join(t, first.ID, "bia")
		second, err := r.g.Start(ctx, "bia", "g2")
		if err != nil {
			t.Fatal(err)
		}
		if err := r.g.Rejoin(ctx, first.ID, "bia"); !errors.Is(err, ErrBusy) {
			t.Fatalf("err=%v", err)
		}
		if rec := groupRequest(r, "bia", http.MethodPost, "/"+first.ID+"/accept?rejoin=1", ""); rec.Code != http.StatusConflict {
			t.Fatalf("status = %d", rec.Code)
		}
		if !r.s.IsParticipant(second.ID, "bia") {
			t.Fatal("bia deveria seguir na outra chamada")
		}
	})
}

// O convite não pode chegar depois do fim: o app tocaria sem nada que o parasse.
func TestGroupConviteNaoSaiDepoisDoFim(t *testing.T) {
	ctx := context.Background()

	t.Run("removida do grupo enquanto a chamada era gravada", func(t *testing.T) {
		r := newGroupRig()
		var pushed []string
		r.g.OnRing(func(x GroupRing) { pushed = x.UserIDs })
		r.slowSave(func() {
			r.dir.remove("g1", "dani")
			r.g.MembersChanged(ctx, "g1", []string{"dani"})
		})
		r.start(t, "ana")
		if got := r.invited(); !same(got, "bia", "caio") || !same(pushed, "bia", "caio") {
			t.Fatalf("convites=%v push=%v", got, pushed)
		}
	})

	t.Run("a chamada acabou enquanto era gravada", func(t *testing.T) {
		r := newGroupRig()
		r.slowSave(func() {
			for id := range r.s.calls {
				_ = r.s.Leave(ctx, id, "ana")
			}
		})
		if _, err := r.g.Start(ctx, "ana", "g1"); err != nil {
			t.Fatal(err)
		}
		if got := r.invited(); len(got) != 0 {
			t.Fatalf("tocou para %v numa chamada encerrada", got)
		}
	})
}

// Quem foi bloqueado não cala o grupo para quem o bloqueou.
func TestGroupToqueMudoNaoAtrapalhaOsOutros(t *testing.T) {
	ctx := context.Background()
	r := newGroupRig()
	r.blocks["bia"] = "ana"
	for i := 0; i < maxRings+2; i++ {
		_ = r.s.Leave(ctx, r.start(t, "ana").ID, "ana")
	}
	call := r.start(t, "ana")
	r.join(t, call.ID, "caio")
	if slices.Contains(r.invited(), "bia") {
		t.Fatal("bia não deveria ouvir ana")
	}
	rung, err := r.g.Ring(ctx, call.ID, "caio", []string{"bia"})
	if err != nil || !same(rung, "bia") || !slices.Contains(r.invited(), "bia") {
		t.Fatalf("caio deveria conseguir chamar bia: rung=%v err=%v", rung, err)
	}
}

// Ligar em dois grupos não revela o bloqueio: com ou sem ele, quem já é chamado
// num grupo aparece fora do toque do outro.
func TestGroupBloqueioNaoApareceEmDoisGrupos(t *testing.T) {
	for _, blocked := range []bool{false, true} {
		r := newGroupRig()
		r.dir.members["g3"] = []string{"ana", "bia"}
		if blocked {
			r.blocks["bia"] = "ana"
		}
		call := r.start(t, "ana")
		r.join(t, call.ID, "caio") // segura a chamada, e bia continua sendo chamada
		if _, err := r.g.Start(context.Background(), "ana", "g3"); err != nil {
			t.Fatal(err)
		}
		if st := r.lastState(t, "ana"); st.ConversationID != "g3" || len(st.Ringing) != 0 {
			t.Fatalf("bloqueada=%v: %+v", blocked, st)
		}
	}
}

func TestGroupFalhaDoBancoNaoEhRemocao(t *testing.T) {
	r := newGroupRig()
	call := r.start(t, "ana")
	r.join(t, call.ID, "bia")
	r.dir.fail(errors.New("banco fora"))
	if rec := groupRequest(r, "bia", http.MethodPost, "/"+call.ID+"/accept?rejoin=1", ""); rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d: 403 faria o app sair da chamada", rec.Code)
	}
	if err := r.g.stillMember(context.Background(), "g1", call.ID, "bia"); err != nil || !r.s.IsParticipant(call.ID, "bia") {
		t.Fatalf("err=%v", err)
	}
}

// A conta já saiu do banco quando a chamada a tira: quem fica precisa saber.
func TestContaExcluidaAvisaASaida(t *testing.T) {
	r := newGroupRig()
	call := r.start(t, "ana")
	r.join(t, call.ID, "bia")
	r.s.lookupUser = func(context.Context, string) (UserInfo, error) { return UserInfo{}, errors.New("no rows") }
	r.g.AccountDeleted(context.Background(), "bia")
	if got := r.pub.eventsOf("call:left"); len(got) != 1 {
		t.Fatalf("%d call:left", len(got))
	}
}
