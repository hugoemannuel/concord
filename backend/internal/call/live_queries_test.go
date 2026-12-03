package call

import (
	"context"
	"testing"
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
