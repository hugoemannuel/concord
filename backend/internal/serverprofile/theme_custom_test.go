package serverprofile

import (
	"encoding/json"
	"errors"
	"reflect"
	"strings"
	"testing"
)

func TestCleanThemeCustom(t *testing.T) {
	cases := []struct {
		name string
		in   ThemeCustom
		want *ThemeCustom
		ok   bool
	}{
		{"vazio volta ao padrão", ThemeCustom{}, nil, true},
		{"lista de cores vazia também", ThemeCustom{Colors: []string{}, Angle: 90}, nil, true},
		{"uma cor: minúsculas e sem ângulo", ThemeCustom{Colors: []string{"#FF0000"}, Angle: 45}, &ThemeCustom{Colors: []string{"#ff0000"}}, true},
		{"degradê guarda o ângulo", ThemeCustom{Colors: []string{"#112233", "#445566"}, Angle: 135}, &ThemeCustom{Colors: []string{"#112233", "#445566"}, Angle: 135}, true},
		{"borda e texto", ThemeCustom{Border: "#ABCDEF", Text: "#FFFFFF"}, &ThemeCustom{Border: "#abcdef", Text: "#ffffff"}, true},
		{"desfoque e posição no limite", ThemeCustom{Blur: MaxThemeBlur, Position: "top-left"}, &ThemeCustom{Blur: MaxThemeBlur, Position: "top-left"}, true},
		{"cinco cores", ThemeCustom{Colors: []string{"#000000", "#000000", "#000000", "#000000", "#000000"}}, nil, false},
		{"cor com CSS", ThemeCustom{Colors: []string{"red;background:url(x)"}}, nil, false},
		{"borda com CSS", ThemeCustom{Border: "#fff}body{display:none"}, nil, false},
		{"texto em hex curto", ThemeCustom{Text: "#fff"}, nil, false},
		{"ângulo de 360", ThemeCustom{Colors: []string{"#000000", "#ffffff"}, Angle: 360}, nil, false},
		{"ângulo negativo", ThemeCustom{Colors: []string{"#000000", "#ffffff"}, Angle: -1}, nil, false},
		{"desfoque demais", ThemeCustom{Blur: MaxThemeBlur + 1}, nil, false},
		{"desfoque negativo", ThemeCustom{Blur: -1}, nil, false},
		{"posição com CSS", ThemeCustom{Position: "top left"}, nil, false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got, err := cleanThemeCustom(c.in)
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
				t.Fatalf("fundo = %+v, quer %+v", got, c.want)
			}
		})
	}
}

// O app antigo, o do celular e a IA mandam o fundo sem "custom": o que foi feito à mão fica.
// Só o vazio explícito (o "Restaurar padrão") apaga.
func TestSalvarOFundoSemConhecerAParteNovaNaoApaga(t *testing.T) {
	custom := &ThemeCustom{Colors: []string{"#112233"}, Text: "#ffffff", Blur: 8}
	base := Profile{Theme: Theme{Starter: "oceano", Dim: 50, Custom: custom}}
	cases := []struct {
		name, body string
		want       Theme
	}{
		{"campo ausente mantém", `{"theme":{"starter":"grafite","image":"","dim":30}}`, Theme{Starter: "grafite", Dim: 30, Custom: custom}},
		{"nulo é o mesmo que ausente", `{"theme":{"starter":"","image":"","dim":50,"custom":null}}`, Theme{Dim: 50, Custom: custom}},
		{"outra seção não mexe no fundo", `{"description":"oi"}`, base.Theme},
		{"vazio explícito restaura o padrão", `{"theme":{"starter":"","image":"","dim":50,"custom":{}}}`, Theme{Dim: 50}},
		{"o que veio substitui inteiro", `{"theme":{"starter":"oceano","image":"","dim":50,"custom":{"border":"#00FF00"}}}`, Theme{Starter: "oceano", Dim: 50, Custom: &ThemeCustom{Border: "#00ff00"}}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			var patch Patch
			if err := json.Unmarshal([]byte(c.body), &patch); err != nil {
				t.Fatal(err)
			}
			next, _, err := applyPatch(base, "s1", patch)
			if err != nil {
				t.Fatal(err)
			}
			if !reflect.DeepEqual(next.Theme, c.want) {
				t.Fatalf("fundo = %+v (feito à mão %+v), quer %+v", next.Theme, next.Theme.Custom, c.want)
			}
		})
	}
}

// Sem nada feito à mão a resposta sai igual à de antes: o app antigo não vê campo novo.
func TestFundoSemParteNovaSaiComoAntes(t *testing.T) {
	raw, err := json.Marshal(Theme{Starter: "oceano", Dim: 50})
	if err != nil {
		t.Fatal(err)
	}
	if string(raw) != `{"starter":"oceano","image":"","dim":50}` {
		t.Errorf("fundo = %s", raw)
	}
}

func TestAuditoriaDoFundoFeitoAMao(t *testing.T) {
	before := Profile{Theme: Theme{Starter: "oceano", Dim: 50}}
	after := Profile{Theme: Theme{Starter: "oceano", Dim: 50, Custom: &ThemeCustom{
		Colors: []string{"#112233", "#445566"}, Angle: 90, Border: "#00ff00", Text: "#ffffff", Blur: 8, Position: "top",
	}}}
	got := map[string]any{}
	for _, c := range profileChanges(before, after) {
		got[c.Field] = c.After
	}
	want := map[string]any{
		"server_theme_colors": "#112233, #445566 · 90°", "server_theme_border": "#00ff00",
		"server_theme_text": "#ffffff", "server_theme_blur": 8, "server_theme_position": "top",
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("registro = %v, quer %v", got, want)
	}
	if again := profileChanges(after, after); len(again) != 0 {
		t.Errorf("sem mudança gravou %v", again)
	}
	var fields []string
	for _, c := range profileChanges(after, before) {
		fields = append(fields, c.Field)
	}
	if len(fields) != len(want) {
		t.Errorf("restaurar o padrão gravou %s", strings.Join(fields, ", "))
	}
}
