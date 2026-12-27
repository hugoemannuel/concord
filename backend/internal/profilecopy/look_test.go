package profilecopy

import (
	"testing"

	"gin-quickstart/backend/internal/cosmetics"
	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/namestyle"
	"gin-quickstart/backend/internal/profiletheme"
	"gin-quickstart/backend/internal/user"
)

func ptr[T any](v T) *T { return &v }

func text(s *string) string {
	if s == nil {
		return "<nada>"
	}
	return *s
}

func themed(effect string) profiletheme.Theme {
	t := profiletheme.Default()
	t.Effect = effect
	return t
}

func ana() user.PublicProfile {
	return user.PublicProfile{
		ID: anaID, DisplayName: "Ana", Bio: "bio da ana",
		AvatarURL: ptr("/api/profile-media/avatar"), BannerURL: ptr("/api/profile-media/banner"),
		BannerColor:  ptr("#112233"),
		NameStyle:    namestyle.Style{Font: "default", Effect: "neon", Colors: []string{"#ff0000"}},
		ProfileTheme: themed("snow"),
		Look:         cosmetics.Look{NameplateURL: ptr("faixa-global"), AvatarDecorationID: ptr("fumaca_neon")},
	}
}

func TestLookOfPerfilGlobal(t *testing.T) {
	got := lookOf(ana(), memberprofile.Overrides{})
	if text(got.BannerColor) != "#112233" || got.NameStyle.Effect != "neon" || got.ProfileTheme.Effect != "snow" ||
		text(got.NameplateURL) != "faixa-global" || text(got.AvatarDecorationID) != "fumaca_neon" {
		t.Fatalf("visual = %+v", got)
	}
}

func TestLookOfTrocaOQueAPessoaMudouNoServidor(t *testing.T) {
	got := lookOf(ana(), memberprofile.Overrides{
		BannerColor:  ptr("#445566"),
		NameStyle:    &namestyle.Style{Font: "default", Effect: "solid", Colors: []string{}},
		ProfileTheme: ptr(themed("rain")),
	})
	if text(got.BannerColor) != "#445566" || got.NameStyle.Effect != "solid" || got.ProfileTheme.Effect != "rain" {
		t.Fatalf("visual do servidor = %+v", got)
	}
	if text(got.NameplateURL) != "faixa-global" || text(got.AvatarDecorationID) != "fumaca_neon" {
		t.Fatalf("o que ela não trocou vem do global: %+v", got)
	}
}

func TestLookOfSemEstiloDeNome(t *testing.T) {
	p := ana()
	p.NameStyle = namestyle.Style{}
	if got := lookOf(p, memberprofile.Overrides{}); got.NameStyle.Font != namestyle.Default().Font {
		t.Fatalf("estilo = %+v", got.NameStyle)
	}
}

func TestNameplateOf(t *testing.T) {
	cases := []struct {
		name   string
		server memberprofile.Overrides
		want   string
	}{
		{"sem nada no servidor", memberprofile.Overrides{}, "faixa-global"},
		{"desligada no servidor", memberprofile.Overrides{NameplateMode: ptr("off")}, "<nada>"},
		{"outra no servidor", memberprofile.Overrides{NameplateMode: ptr("custom"), NameplateURL: ptr("faixa-de-la")}, "faixa-de-la"},
		{"banner do servidor virou a faixa", memberprofile.Overrides{NameplateURL: ptr("banner-de-la")}, "banner-de-la"},
	}
	for _, c := range cases {
		if got := text(nameplateOf(ana(), c.server)); got != c.want {
			t.Errorf("%s: %s, quer %s", c.name, got, c.want)
		}
	}
}

func TestDecorationOf(t *testing.T) {
	cases := []struct {
		name   string
		server *string
		want   string
	}{
		{"sem nada no servidor", nil, "fumaca_neon"},
		{"desligada no servidor", ptr(cosmetics.DecorationNone), "<nada>"},
		{"outra no servidor", ptr("anel_dourado"), "anel_dourado"},
		{"uma que saiu do catálogo", ptr("nao_existe_mais"), "<nada>"},
	}
	for _, c := range cases {
		if got := text(decorationOf(ana(), memberprofile.Overrides{AvatarDecorationID: c.server})); got != c.want {
			t.Errorf("%s: %s, quer %s", c.name, got, c.want)
		}
	}
}
