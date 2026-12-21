package call

import (
	"context"
	"errors"
	"testing"
	"time"

	"gin-quickstart/backend/internal/conversation"
)

// Ligar e desligar sem parar na DM: o chamado ouve no máximo maxRings toques por
// período, e a recusa não tira quem liga da chamada em que está.
func TestLimiteDeToqueNaDM(t *testing.T) {
	ctx := context.Background()
	s, pub := roomRig()
	s.ring.timeout = time.Hour
	s.findConversation = func(context.Context, string) (*conversation.Conversation, error) { return dmConv("bia", "caio"), nil }
	for i := 0; i < maxRings; i++ {
		call, err := s.StartDM(ctx, "bia", "cv-1")
		if err != nil {
			t.Fatalf("toque %d: %v", i+1, err)
		}
		if again, err := s.StartDM(ctx, "bia", "cv-1"); err != nil || again.ID != call.ID {
			t.Fatalf("ligar com a chamada no ar volta para ela: %v", err)
		}
		_ = s.Leave(ctx, call.ID, "bia")
	}
	s.calls["call-1"].participants["bia"] = &participantState{userID: "bia"}
	s.busy["bia"] = "call-1"
	if _, err := s.StartDM(ctx, "bia", "cv-1"); !errors.Is(err, ErrRingLimit) {
		t.Fatalf("err=%v", err)
	}
	if !s.IsParticipant("call-1", "bia") || len(pub.eventsOf("call:invite")) != maxRings {
		t.Fatalf("convites=%d", len(pub.eventsOf("call:invite")))
	}
	// Quem recebe liga de volta: a conta é de quem é chamado.
	if _, err := s.StartDM(ctx, "caio", "cv-1"); err != nil {
		t.Fatal(err)
	}
}

func TestAtenderZeraOLimiteDaDM(t *testing.T) {
	ctx := context.Background()
	s, _ := answerRig()
	conv := "cv-1"
	s.calls["call-1"].info.ConversationID = &conv
	for i := 0; i < maxRings; i++ {
		s.ring.allow(conv, "bia")
	}
	if !s.ring.limited(conv, "bia") {
		t.Fatal("deveria estar no limite")
	}
	if err := s.Accept(ctx, "call-1", "bia"); err != nil {
		t.Fatal(err)
	}
	if s.ring.limited(conv, "bia") {
		t.Fatal("atender deveria zerar")
	}
}

// Ana ligou várias vezes sem resposta; bia retornou e ana atendeu: falaram, então
// ana pode ligar de novo.
func TestRetornoDaLigacaoZeraParaOsDois(t *testing.T) {
	s, _ := answerRig()
	conv := "cv-1"
	s.calls["call-1"].info.ConversationID = &conv
	for i := 0; i < maxRings; i++ {
		s.ring.allow(conv, "ana")
	}
	if err := s.Accept(context.Background(), "call-1", "bia"); err != nil {
		t.Fatal(err)
	}
	if s.ring.limited(conv, "ana") {
		t.Fatal("deveria zerar também para quem ligou")
	}
}
