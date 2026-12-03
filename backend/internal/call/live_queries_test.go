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
