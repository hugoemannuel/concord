package previa

import (
	"reflect"
	"testing"
)

func TestSemPreviaTodoMundoVe(t *testing.T) {
	g, unknown := New(nil, []string{"time"})
	if unknown != nil {
		t.Fatalf("desconhecidos = %v", unknown)
	}
	for _, f := range []string{Creditos, Palpites} {
		if g.Visible(f) != nil {
			t.Errorf("%s fora da prévia devolveu predicado (nil = todo mundo)", f)
		}
	}
}

func TestEmPreviaSoOTimeVe(t *testing.T) {
	g, _ := New([]string{" Palpites "}, []string{"ana", "bia"})
	visible := g.Visible(Palpites)
	if visible == nil {
		t.Fatal("palpites em prévia sem predicado")
	}
	if !visible("ana") || !visible("bia") || visible("caio") || visible("") {
		t.Fatal("só o time vê")
	}
	if g.Visible(Creditos) != nil {
		t.Fatal("créditos não está na lista: todo mundo vê")
	}
}

func TestPreviaSemTimeNinguemVe(t *testing.T) {
	g, _ := New([]string{Creditos}, nil)
	if visible := g.Visible(Creditos); visible == nil || visible("ana") {
		t.Fatal("prévia sem time: ninguém vê")
	}
}

func TestNomeDesconhecidoEhIgnorado(t *testing.T) {
	g, unknown := New([]string{"creditos", "loja", "", "rifas"}, []string{"ana"})
	if !reflect.DeepEqual(unknown, []string{"loja", "rifas"}) {
		t.Fatalf("desconhecidos = %v", unknown)
	}
	if g.Visible(Creditos) == nil || g.Visible("loja") != nil {
		t.Fatal("só o nome conhecido entra na prévia")
	}
}

func TestGateNilTodoMundoVe(t *testing.T) {
	var g *Gate
	if g.Visible(Creditos) != nil {
		t.Fatal("gate nil = sem prévia")
	}
}

// "nenhum" abre tudo sem aviso: o deploy não apaga a linha do .env quando a
// variable fica vazia, então é assim que se tira o último recurso da prévia.
func TestNenhumAbreTudoSemAviso(t *testing.T) {
	g, unknown := New([]string{"nenhum"}, []string{"ana"})
	if unknown != nil || g.Visible(Creditos) != nil || g.Visible(Palpites) != nil {
		t.Fatalf("nenhum = %v", unknown)
	}
}
