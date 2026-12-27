package serverranking

import (
	"testing"

	"gin-quickstart/backend/internal/serverprofile"
)

func icon() *string { s := "/i.png"; return &s }

func TestForViewerOcultaParaQuemNaoEMembro(t *testing.T) {
	in := []Entry{{Position: 3, ServerID: "a", Name: "Secreto", IconURL: icon(), MemberCount: 9, Level: 4, XP: 50, show: false}}
	got := forViewer(in, map[string]bool{}, nil)[0]
	if !got.Hidden || got.Name != "" || got.IconURL != nil || got.ServerID != "" || got.IsMember {
		t.Fatalf("vazou: %+v", got)
	}
	if got.Position != 3 || got.MemberCount != 9 || got.Level != 4 || got.XP != 50 {
		t.Errorf("perdeu dados públicos: %+v", got)
	}
}

func TestForViewerMembroVeOculto(t *testing.T) {
	in := []Entry{{ServerID: "a", Name: "Secreto", IconURL: icon(), show: false}}
	got := forViewer(in, map[string]bool{"a": true}, nil)[0]
	if got.Hidden || got.Name != "Secreto" || got.IconURL == nil || !got.IsMember {
		t.Fatalf("membro: %+v", got)
	}
}

// O banner segue o perfil do servidor: oculto no rank ou perfil privado, só
// membro vê.
func TestForViewerBanner(t *testing.T) {
	cases := []struct {
		name                          string
		show, private, member, wanted bool
	}{
		{name: "aberto", show: true, wanted: true},
		{name: "perfil privado, de fora", show: true, private: true},
		{name: "perfil privado, membro", show: true, private: true, member: true, wanted: true},
		{name: "oculto no rank, de fora"},
		{name: "oculto no rank, membro", member: true, wanted: true},
	}
	for _, c := range cases {
		banners := map[string]serverprofile.ServerBanner{"a": {Art: serverprofile.Art{Preset: "rosa"}, Private: c.private}}
		got := forViewer([]Entry{{ServerID: "a", show: c.show}}, map[string]bool{"a": c.member}, banners)[0]
		if (got.Banner != nil) != c.wanted {
			t.Errorf("%s: banner = %+v, quer visível = %v", c.name, got.Banner, c.wanted)
		}
	}
}

func TestForViewerVisivelParaTodos(t *testing.T) {
	in := []Entry{{ServerID: "a", Name: "Aberto", show: true}}
	got := forViewer(in, map[string]bool{}, nil)[0]
	if got.Hidden || got.Name != "Aberto" || got.ServerID != "a" || got.IsMember {
		t.Fatalf("visível: %+v", got)
	}
}
