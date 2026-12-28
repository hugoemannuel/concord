package main

import (
	"slices"
	"testing"

	"gin-quickstart/backend/internal/serverprofile"
)

func TestRetratoDoServidorVemDoCartao(t *testing.T) {
	icon := "/api/profile-media/i"
	got := toServerSnapshot(&serverprofile.Card{ServerID: "s1", Name: "Clube", IconURL: &icon, MemberCount: 3, Profile: &serverprofile.Profile{
		Banner: serverprofile.Art{Image: "capa"}, Strip: serverprofile.Art{Image: "faixa"}, Theme: serverprofile.Theme{Image: "fundo"},
		Description: "oi", Tag: &serverprofile.Tag{Name: "ABC"},
		Traits: []serverprofile.Trait{{Emoji: "🎮", Text: "Jogos"}, {Text: "sem emoji"}},
		Games:  []serverprofile.Game{{Name: "Xadrez"}},
	}})
	if got.IconURL != icon || got.BannerURL != "capa" || got.StripURL != "faixa" || got.ThemeURL != "fundo" || got.Tag != "ABC" || got.MemberCount != 3 || got.Limited {
		t.Fatalf("retrato = %+v", got)
	}
	if !slices.Equal(got.Traits, []string{"🎮 Jogos", "sem emoji"}) || !slices.Equal(got.Games, []string{"Xadrez"}) {
		t.Fatalf("traços %q, jogos %q", got.Traits, got.Games)
	}
	if vazio := toServerSnapshot(&serverprofile.Card{ServerID: "s1", Name: "Clube", Profile: &serverprofile.Profile{}}); vazio.IconURL != "" || vazio.Tag != "" {
		t.Fatalf("sem ícone nem tag = %+v", vazio)
	}
}
