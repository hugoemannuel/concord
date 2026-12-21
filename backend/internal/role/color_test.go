package role

import (
	"errors"
	"testing"
)

func colorOf(r Role) [3]any {
	show := func(p *int) any {
		if p == nil {
			return nil
		}
		return *p
	}
	return [3]any{r.ColorStyle, show(r.Color), show(r.ColorSecondary)}
}

func TestApplyColor(t *testing.T) {
	gradient := Role{Color: ptr(0x111111), ColorStyle: StyleGradient, ColorSecondary: ptr(0x222222)}
	plain := Role{Color: ptr(0x111111), ColorStyle: StyleSolid}
	bare := Role{ColorStyle: StyleSolid}
	tests := []struct {
		name string
		role Role
		in   Input
		want [3]any
	}{
		{"nada pedido: fica como está", gradient, Input{}, [3]any{StyleGradient, 0x111111, 0x222222}},
		{"degradê com as duas cores", bare, Input{ColorStyle: ptr(StyleGradient), Color: ptr(1), ColorSecondary: ptr(2)}, [3]any{StyleGradient, 1, 2}},
		{"degradê aproveita a cor que o cargo já tem", plain, Input{ColorStyle: ptr(StyleGradient), ColorSecondary: ptr(2)}, [3]any{StyleGradient, 0x111111, 2}},
		{"só a segunda cor mantém o degradê", gradient, Input{ColorSecondary: ptr(3)}, [3]any{StyleGradient, 0x111111, 3}},
		{"holográfico grava a primeira cor do preset", gradient, Input{ColorStyle: ptr(StyleHolographic), Color: ptr(5)}, [3]any{StyleHolographic, HolographicColors[0], nil}},
		{"app antigo troca a cor: volta a ser lisa", gradient, Input{Color: ptr(7)}, [3]any{StyleSolid, 7, nil}},
		{"app antigo tira a cor", gradient, Input{ClearColor: true}, [3]any{StyleSolid, nil, nil}},
		{"voltar para lisa mantém a primeira cor", gradient, Input{ColorStyle: ptr(StyleSolid)}, [3]any{StyleSolid, 0x111111, nil}},
		{"segunda cor num cargo liso não vale", plain, Input{ColorSecondary: ptr(3)}, [3]any{StyleSolid, 0x111111, nil}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			role := tt.role
			if err := applyColor(&role, tt.in); err != nil {
				t.Fatal(err)
			}
			if got := colorOf(role); got != tt.want {
				t.Errorf("cor = %v, quer %v", got, tt.want)
			}
		})
	}
}

func TestApplyColorRecusa(t *testing.T) {
	tests := []struct {
		name string
		in   Input
	}{
		{"degradê sem a segunda cor", Input{ColorStyle: ptr(StyleGradient), Color: ptr(1)}},
		{"degradê sem a primeira cor", Input{ColorStyle: ptr(StyleGradient), ColorSecondary: ptr(1)}},
		{"estilo desconhecido", Input{ColorStyle: ptr("arco-iris"), Color: ptr(1)}},
		{"primeira cor fora da faixa", Input{Color: ptr(0x1000000)}},
		{"segunda cor negativa", Input{ColorStyle: ptr(StyleGradient), Color: ptr(1), ColorSecondary: ptr(-1)}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			role := Role{ColorStyle: StyleSolid}
			if err := applyColor(&role, tt.in); !errors.Is(err, ErrInvalidColor) {
				t.Fatalf("err = %v, quer ErrInvalidColor", err)
			}
			if got := colorOf(role); got != [3]any{StyleSolid, nil, nil} {
				t.Errorf("a recusa mexeu no cargo: %v", got)
			}
		})
	}
}

// Trocar as cores não vaza para o cargo guardado no cache de permissões.
func TestApplyColorNaoAlteraOSnapshot(t *testing.T) {
	asked := 9
	role := Role{ColorStyle: StyleSolid}
	if err := applyColor(&role, Input{Color: &asked}); err != nil {
		t.Fatal(err)
	}
	asked = 10
	if *role.Color != 9 {
		t.Errorf("a cor mudou junto com o pedido: %d", *role.Color)
	}
}

func TestEveryoneNaoTemEstiloDeCor(t *testing.T) {
	s, f, _ := setup()
	everyone := f.snap.Everyone.ID
	for _, in := range []Input{{ColorStyle: ptr(StyleHolographic)}, {ColorSecondary: ptr(1)}} {
		if _, err := s.Update(ctx, "s1", "dono", everyone, in); !errors.Is(err, ErrEveryoneRole) {
			t.Errorf("%+v: err = %v, quer ErrEveryoneRole", in, err)
		}
	}
}

func TestCargoNovoNasceComCorLisa(t *testing.T) {
	s, _, _ := setup()
	created, err := s.Create(ctx, "s1", "dono", Input{})
	if err != nil {
		t.Fatal(err)
	}
	if created.ColorStyle != StyleSolid {
		t.Errorf("estilo = %q, quer %q", created.ColorStyle, StyleSolid)
	}
}
