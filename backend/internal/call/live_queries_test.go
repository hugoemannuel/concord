package call

import (
	"context"
	"errors"
	"testing"

	"gin-quickstart/backend/internal/conversation"
)

func TestIsSharing(t *testing.T) {
	s := serviceWithCall("call-1", "ana", "bia")
	s.screenSharers["call-1"] = map[string]struct{}{"ana": {}, "eli": {}}
	if !s.IsSharing("call-1", "ana") {
		t.Fatal("ana transmite")
	}
	if s.IsSharing("call-1", "bia") || s.IsSharing("call-2", "ana") {
		t.Fatal("bia não transmite; call-2 não existe")
	}
	// eli ficou marcada mas saiu da call.
	if s.IsSharing("call-1", "eli") {
		t.Fatal("quem saiu não transmite")
	}
	s.calls["call-1"].info.Status = StatusEnded
	if s.IsSharing("call-1", "ana") {
		t.Fatal("call encerrada")
	}
}

func TestSharers(t *testing.T) {
	s := serviceWithCall("call-1", "ana", "bia", "caio")
	s.screenSharers["call-1"] = map[string]struct{}{"caio": {}, "ana": {}, "eli": {}}
	// Em ordem; eli ficou marcada mas saiu da call.
	if got := s.Sharers("call-1"); len(got) != 2 || got[0] != "ana" || got[1] != "caio" {
		t.Fatalf("transmitindo = %v", got)
	}
	if got := s.Sharers("call-2"); len(got) != 0 {
		t.Fatalf("call que não existe = %v", got)
	}
	s.calls["call-1"].info.Status = StatusEnded
	if got := s.Sharers("call-1"); len(got) != 0 {
		t.Fatalf("call encerrada = %v", got)
	}
}

func TestCanModerate(t *testing.T) {
	svc, _, _ := newVoiceService(voiceSnapshot())
	putInCall(svc, "c1", "geral", "ana", "mod")
	ctx := context.Background()
	for _, who := range []string{"mod", "chefe", "dono"} {
		if !svc.CanModerate(ctx, "c1", who) {
			t.Errorf("%s modera", who)
		}
	}
	for _, who := range []string{"ana", "vip", "estranho"} {
		if svc.CanModerate(ctx, "c1", who) {
			t.Errorf("%s não modera", who)
		}
	}
	if svc.CanModerate(ctx, "nao-existe", "mod") {
		t.Error("call inexistente")
	}
	dm := serviceWithCall("dm-1", "ana", "bia")
	dm.calls["dm-1"].info.Type = TypeDM
	if dm.CanModerate(ctx, "dm-1", "ana") {
		t.Error("DM não tem moderador")
	}
}

// BelongsToPlace: fora da call, ainda vê o canal do servidor (membro com
// ViewChannel) ou é um dos dois da DM.
func TestBelongsToPlaceCanal(t *testing.T) {
	svc, _, _ := newVoiceService(voiceSnapshot())
	putInCall(svc, "c1", "geral", "mod")
	putInCall(svc, "c2", "vip-voz", "mod")
	ctx := context.Background()
	// ana nunca esteve na call (ou saiu): ainda é membro e vê o canal.
	if !svc.BelongsToPlace(ctx, "c1", "ana") || !svc.BelongsToPlace(ctx, "c2", "vip") {
		t.Fatal("membro que vê o canal pertence")
	}
	if svc.BelongsToPlace(ctx, "c1", "estranho") {
		t.Fatal("quem saiu do servidor não pertence")
	}
	if svc.BelongsToPlace(ctx, "c2", "ana") {
		t.Fatal("quem não vê o canal não pertence")
	}
	if svc.BelongsToPlace(ctx, "nao-existe", "ana") {
		t.Fatal("call que não existe")
	}
	svc.calls["c1"].info.Status = StatusEnded
	if !svc.BelongsToPlace(ctx, "c1", "ana") {
		t.Fatal("call encerrada ainda na memória")
	}
}

func TestBelongsToPlaceDM(t *testing.T) {
	s := serviceWithCall("dm-1", "ana")
	conv := "conv-1"
	s.calls["dm-1"].info.Type, s.calls["dm-1"].info.ConversationID = TypeDM, &conv
	var findErr error
	s.findConversation = func(_ context.Context, id string) (*conversation.Conversation, error) {
		if id != conv {
			return nil, errors.New("outra conversa")
		}
		return &conversation.Conversation{ID: conv, Type: "dm", UserAID: "ana", UserBID: "bia"}, findErr
	}
	ctx := context.Background()
	if !s.BelongsToPlace(ctx, "dm-1", "bia") || !s.BelongsToPlace(ctx, "dm-1", "ana") {
		t.Fatal("os dois da DM pertencem, mesmo fora da call")
	}
	if s.BelongsToPlace(ctx, "dm-1", "caio") {
		t.Fatal("quem não é da DM")
	}
	findErr = errors.New("banco fora")
	if s.BelongsToPlace(ctx, "dm-1", "ana") {
		t.Fatal("erro ao ler a conversa")
	}
	s.calls["dm-1"].info.ConversationID = nil
	if s.BelongsToPlace(ctx, "dm-1", "ana") {
		t.Fatal("DM sem conversa")
	}
}
