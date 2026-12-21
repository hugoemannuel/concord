package call

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"
)

// roomRig: chamada "call-1" com ana dentro, os nomes e o publicador falsos.
func roomRig() (*Service, *fakePublisher) {
	pub := &fakePublisher{}
	s := serviceWithCall("call-1", "ana")
	s.publisher = pub
	s.busy["ana"] = "call-1"
	s.lookupUser = func(_ context.Context, id string) (UserInfo, error) {
		return UserInfo{ID: id, Username: id, DisplayName: "Nome " + id}, nil
	}
	return s, pub
}

func TestLeave(t *testing.T) {
	ctx := context.Background()

	t.Run("o último a sair encerra a chamada", func(t *testing.T) {
		s, pub := roomRig()
		if err := s.Leave(ctx, "call-1", "ana"); err != nil {
			t.Fatal(err)
		}
		if _, alive := s.calls["call-1"]; alive || s.IsBusy("ana") {
			t.Fatal("a chamada deveria ter acabado")
		}
		if len(pub.eventsOf("call:left")) != 1 || len(pub.eventsOf("call:ended")) != 1 {
			t.Fatalf("eventos = %v", pub.sent)
		}
	})

	t.Run("com gente dentro a chamada continua", func(t *testing.T) {
		s, pub := roomRig()
		s.calls["call-1"].participants["bia"] = &participantState{userID: "bia"}
		if err := s.Leave(ctx, "call-1", "ana"); err != nil {
			t.Fatal(err)
		}
		if !s.IsParticipant("call-1", "bia") || len(pub.eventsOf("call:ended")) != 0 {
			t.Fatal("a chamada não deveria ter acabado")
		}
	})

	t.Run("quem não está na chamada não muda nada", func(t *testing.T) {
		s, pub := roomRig()
		if err := s.Leave(ctx, "call-1", "bia"); err != nil || len(pub.sent) != 0 {
			t.Fatalf("err=%v eventos=%v", err, pub.sent)
		}
		if err := s.Leave(ctx, "outra", "bia"); !errors.Is(err, ErrNotFound) {
			t.Fatalf("err=%v", err)
		}
	})
}

// Alguém entra bem na hora em que o último sai: ou a chamada acabou (e ele não
// entrou) ou ela continua com ele dentro. Nunca uma chamada encerrada por cima
// de quem acabou de entrar.
func TestLeaveNaoEncerraPorCimaDeQuemEntrou(t *testing.T) {
	for i := 0; i < 200; i++ {
		s, _ := roomRig()
		ac := s.calls["call-1"]
		var seated bool
		var wg sync.WaitGroup
		wg.Add(2)
		go func() {
			defer wg.Done()
			_ = s.Leave(context.Background(), "call-1", "ana")
		}()
		go func() {
			defer wg.Done()
			s.mu.Lock()
			defer s.mu.Unlock()
			if s.calls["call-1"] == nil {
				return
			}
			_, err := s.seatLocked(ac, entry{userID: "bia"}, time.Now())
			seated = err == nil
		}()
		wg.Wait()
		if seated != s.IsParticipant("call-1", "bia") {
			t.Fatalf("rodada %d: entrou=%v, mas está na chamada=%v", i, seated, !seated)
		}
	}
}
