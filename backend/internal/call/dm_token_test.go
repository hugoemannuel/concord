package call

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

func tokenRequest(s *Service, userID, callID string) int {
	s.mediaName = func(context.Context, string) string { return userID }
	rec := httptest.NewRecorder()
	tokenRouter(s, userID).ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/api/calls/"+callID+"/token", nil))
	return rec.Code
}

// Regressão (31/12/2026): o app Android manda o call:accept pelo WebSocket e pede o token por HTTP; o token
// chegava de 4 a 300 ms antes, levava 403 e a ligação caía. Quem foi chamado e pede o token está atendendo.
func TestTokenAnswersRingingDM(t *testing.T) {
	s, pub := answerRig()

	if code := tokenRequest(s, "bia", "call-1"); code != http.StatusOK {
		t.Fatalf("token do chamado antes do call:accept = %d, want 200", code)
	}
	if !s.IsParticipant("call-1", "bia") || s.calls["call-1"].info.Status != StatusActive {
		t.Fatal("pedir o token deveria atender a chamada")
	}
	// O call:accept atrasado não anuncia de novo.
	if err := s.Accept(context.Background(), "call-1", "bia"); err != nil {
		t.Fatalf("call:accept atrasado: %v", err)
	}
	if n := len(pub.eventsOf("call:accept")); n != 1 {
		t.Fatalf("call:accept anunciado %d vezes, want 1", n)
	}
}

func TestTokenOutsideTheCall(t *testing.T) {
	t.Run("quem não foi chamado não entra", func(t *testing.T) {
		s, _ := answerRig()
		if code := tokenRequest(s, "intruso", "call-1"); code != http.StatusForbidden {
			t.Fatalf("status = %d, want 403", code)
		}
		if s.IsParticipant("call-1", "intruso") {
			t.Fatal("intruso entrou na chamada")
		}
	})

	t.Run("quem atendeu e já saiu não volta por um token atrasado", func(t *testing.T) {
		s, _ := answerRig()
		ctx := context.Background()
		if err := s.Accept(ctx, "call-1", "bia"); err != nil {
			t.Fatal(err)
		}
		if err := s.Leave(ctx, "call-1", "bia"); err != nil {
			t.Fatal(err)
		}
		if code := tokenRequest(s, "bia", "call-1"); code != http.StatusForbidden {
			t.Fatalf("status = %d, want 403", code)
		}
		if s.IsParticipant("call-1", "bia") {
			t.Fatal("bia virou fantasma na chamada de que saiu")
		}
	})

	t.Run("chamada que já acabou é 404, não falta de permissão", func(t *testing.T) {
		s, _ := answerRig()
		if err := s.End(context.Background(), "call-1"); err != nil {
			t.Fatal(err)
		}
		if code := tokenRequest(s, "bia", "call-1"); code != http.StatusNotFound {
			t.Fatalf("status = %d, want 404", code)
		}
	})
}
