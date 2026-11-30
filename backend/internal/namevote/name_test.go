package namevote

import (
	"errors"
	"strings"
	"testing"
)

func TestCleanNameNormalizaEspacos(t *testing.T) {
	got, err := CleanName("  Resenha   da  Galera ")
	if err != nil || got != "Resenha da Galera" {
		t.Fatalf("CleanName = %q, %v", got, err)
	}
}

func TestCleanNameAceitaHifenApostrofoEAcento(t *testing.T) {
	for _, in := range []string{"Pé-de-Moleque", "D'Ávila", "Toca 2", "ab"} {
		if _, err := CleanName(in); err != nil {
			t.Errorf("CleanName(%q) = %v, quer aceito", in, err)
		}
	}
}

func TestCleanNameRecusaInvalidos(t *testing.T) {
	for _, in := range []string{"", "   ", "a", strings.Repeat("a", 25), "Toca 🔥", "<b>", "x_y"} {
		if _, err := CleanName(in); !errors.Is(err, ErrInvalidName) {
			t.Errorf("CleanName(%q) = %v, quer ErrInvalidName", in, err)
		}
	}
}

func TestCleanNameConta24Runas(t *testing.T) {
	if _, err := CleanName(strings.Repeat("é", 24)); err != nil {
		t.Fatalf("24 runas com acento devia passar: %v", err)
	}
}

func TestNameKeyIgnoraCaixaAcentoEEspaco(t *testing.T) {
	a, b := NameKey("Pé de Moleque"), NameKey("pe-de-moleque")
	if a != "pedemoleque" || b != "pedemoleque" {
		t.Fatalf("NameKey = %q e %q, quer pedemoleque", a, b)
	}
	if NameKey("D'Ávila Çã") != "davilaca" {
		t.Fatalf("NameKey = %q", NameKey("D'Ávila Çã"))
	}
}
