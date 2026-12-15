package serverprofile

import (
	"encoding/json"
	"errors"
	"reflect"
	"testing"
)

func TestCleanBanner(t *testing.T) {
	cases := []struct {
		name string
		in   Art
		want Art
		ok   bool
	}{
		{"sem cor livre fica como veio", Art{Preset: "azul"}, Art{Preset: "azul"}, true},
		{"sem cor o ângulo zera", Art{Preset: "azul", Angle: 90}, Art{Preset: "azul"}, true},
		{"lista vazia vira nil", Art{Preset: "azul", Colors: []string{}}, Art{Preset: "azul"}, true},
		{"uma cor: maiúsculas viram minúsculas e o ângulo zera", Art{Colors: []string{"#FF0000"}, Angle: 45}, Art{Preset: "vermelho", Colors: []string{"#ff0000"}}, true},
		{"degradê guarda o ângulo", Art{Colors: []string{"#1f97e6", "#000000"}, Angle: 135}, Art{Preset: "azul", Colors: []string{"#1f97e6", "#000000"}, Angle: 135}, true},
		{"a reserva sobrepõe o degradê que veio", Art{Preset: "rosa", Colors: []string{"#4d8f2e", "#ffffff"}}, Art{Preset: "verde", Colors: []string{"#4d8f2e", "#ffffff"}}, true},
		{"imagem continua junto", Art{Image: ImagePath + "0b6d1c9e-6c1a-4f53-9f7d-1a2b3c4d5e6f", Colors: []string{"#191c28"}}, Art{Preset: "noite", Image: ImagePath + "0b6d1c9e-6c1a-4f53-9f7d-1a2b3c4d5e6f", Colors: []string{"#191c28"}}, true},
		{"quatro cores", Art{Colors: []string{"#000000", "#111111", "#222222", "#333333"}, Angle: 359}, Art{Preset: "noite", Colors: []string{"#000000", "#111111", "#222222", "#333333"}, Angle: 359}, true},
		{"cinco cores", Art{Colors: []string{"#000000", "#111111", "#222222", "#333333", "#444444"}}, Art{}, false},
		{"hex curto", Art{Colors: []string{"#fff"}}, Art{}, false},
		{"sem cerquilha", Art{Colors: []string{"ffffff"}}, Art{}, false},
		{"com transparência", Art{Colors: []string{"#ffffff80"}}, Art{}, false},
		{"CSS no lugar da cor", Art{Colors: []string{"red;background:url(x)"}}, Art{}, false},
		{"ângulo negativo", Art{Colors: []string{"#ffffff", "#000000"}, Angle: -1}, Art{}, false},
		{"ângulo de 360", Art{Colors: []string{"#ffffff", "#000000"}, Angle: 360}, Art{}, false},
		{"degradê desconhecido sem cor", Art{Preset: "url(evil)"}, Art{}, false},
		{"imagem de fora com cor", Art{Image: "https://evil.example/x.png", Colors: []string{"#ffffff"}}, Art{}, false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got, err := cleanBanner(c.in)
			if !c.ok {
				if !errors.Is(err, ErrInvalidProfile) {
					t.Fatalf("erro = %v, quer ErrInvalidProfile", err)
				}
				return
			}
			if err != nil {
				t.Fatalf("erro inesperado: %v", err)
			}
			if !reflect.DeepEqual(got, c.want) {
				t.Fatalf("banner = %+v, quer %+v", got, c.want)
			}
		})
	}
}

func TestNearestPreset(t *testing.T) {
	cases := map[string]string{
		"#e6467e": "rosa", "#ffffff": "cinza", "#000000": "noite", "#2cbfae": "turquesa",
		"#e8bd2a": "amarelo", "#7c4dbd": "roxo", "#ea7f24": "laranja", "#3a3f5c": "",
	}
	for color, want := range cases {
		if got := nearestPreset(color); got != want {
			t.Errorf("nearestPreset(%s) = %q, quer %q", color, got, want)
		}
	}
}

func TestCleanStripRecusaCorLivre(t *testing.T) {
	if _, err := cleanStrip(Art{Preset: "azul"}); err != nil {
		t.Fatalf("faixa da paleta: %v", err)
	}
	if _, err := cleanStrip(Art{Colors: []string{"#ffffff"}}); !errors.Is(err, ErrInvalidProfile) {
		t.Fatalf("faixa com cor livre: erro = %v, quer ErrInvalidProfile", err)
	}
}

func TestApplyPatchBannerComCores(t *testing.T) {
	next, _, err := applyPatch(Profile{}, "s1", Patch{Banner: &Art{Colors: []string{"#FF0000", "#0000FF"}, Angle: 90}})
	if err != nil {
		t.Fatal(err)
	}
	want := Art{Preset: "vermelho", Colors: []string{"#ff0000", "#0000ff"}, Angle: 90}
	if !reflect.DeepEqual(next.Banner, want) {
		t.Fatalf("banner = %+v, quer %+v", next.Banner, want)
	}
	if _, _, err := applyPatch(Profile{}, "s1", Patch{Strip: &Art{Colors: []string{"#ff0000"}}}); !errors.Is(err, ErrInvalidProfile) {
		t.Fatalf("faixa com cor livre: erro = %v", err)
	}
}

func TestArtLabelComCores(t *testing.T) {
	cases := []struct {
		art  Art
		want string
	}{
		{Art{Preset: "azul"}, "azul"},
		{Art{Preset: "vermelho", Colors: []string{"#ff0000"}}, "#ff0000"},
		{Art{Preset: "vermelho", Colors: []string{"#ff0000", "#0000ff"}, Angle: 90}, "#ff0000, #0000ff · 90°"},
		{Art{Image: "/api/x", Colors: []string{"#ff0000"}}, "/api/x"},
	}
	for _, c := range cases {
		if got := artLabel(c.art); got != c.want {
			t.Errorf("artLabel(%+v) = %q, quer %q", c.art, got, c.want)
		}
	}
}

// Sem cor livre, o banner sai no JSON igual ao de antes (versões antigas do app).
func TestArtJSONCompativel(t *testing.T) {
	cases := []struct {
		art  Art
		want string
	}{
		{Art{Preset: "azul"}, `{"preset":"azul","image":""}`},
		{Art{Preset: "vermelho", Colors: []string{"#ff0000"}}, `{"preset":"vermelho","image":"","colors":["#ff0000"]}`},
		{Art{Preset: "azul", Colors: []string{"#1f97e6", "#000000"}, Angle: 90}, `{"preset":"azul","image":"","colors":["#1f97e6","#000000"],"angle":90}`},
	}
	for _, c := range cases {
		got, err := json.Marshal(c.art)
		if err != nil || string(got) != c.want {
			t.Errorf("json = %s (%v), quer %s", got, err, c.want)
		}
	}
}

func TestCoresDoBanco(t *testing.T) {
	if colorsFromDB([]string{}) != nil || colorsFromDB(nil) != nil {
		t.Error("lista vazia do banco tem de virar nil")
	}
	if got := colorsFromDB([]string{"#000000"}); len(got) != 1 {
		t.Errorf("colorsFromDB = %v", got)
	}
	if got := bannerColors(Art{}); got == nil || len(got) != 0 {
		t.Errorf("bannerColors(sem cor) = %#v, quer lista vazia", got)
	}
	if got := bannerColors(Art{Colors: []string{"#000000"}}); len(got) != 1 {
		t.Errorf("bannerColors = %v", got)
	}
}
