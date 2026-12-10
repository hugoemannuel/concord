package serverranking

import "testing"

func icon() *string { s := "/i.png"; return &s }

func TestForViewerOcultaParaQuemNaoEMembro(t *testing.T) {
	in := []Entry{{Position: 3, ServerID: "a", Name: "Secreto", IconURL: icon(), MemberCount: 9, Level: 4, XP: 50, show: false}}
	got := forViewer(in, map[string]bool{})[0]
	if !got.Hidden || got.Name != "" || got.IconURL != nil || got.ServerID != "" || got.IsMember {
		t.Fatalf("vazou: %+v", got)
	}
	if got.Position != 3 || got.MemberCount != 9 || got.Level != 4 || got.XP != 50 {
		t.Errorf("perdeu dados públicos: %+v", got)
	}
}

func TestForViewerMembroVeOculto(t *testing.T) {
	in := []Entry{{ServerID: "a", Name: "Secreto", IconURL: icon(), show: false}}
	got := forViewer(in, map[string]bool{"a": true})[0]
	if got.Hidden || got.Name != "Secreto" || got.IconURL == nil || !got.IsMember {
		t.Fatalf("membro: %+v", got)
	}
}

func TestForViewerVisivelParaTodos(t *testing.T) {
	in := []Entry{{ServerID: "a", Name: "Aberto", show: true}}
	got := forViewer(in, map[string]bool{})[0]
	if got.Hidden || got.Name != "Aberto" || got.ServerID != "a" || got.IsMember {
		t.Fatalf("visível: %+v", got)
	}
}
