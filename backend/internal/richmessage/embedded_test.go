package richmessage

import (
	"errors"
	"testing"
)

// Embeds e botões dentro de outro formato: o caminho do erro é o de lá.
func TestNodeLeEmbedsEComponentesNoCaminhoDeFora(t *testing.T) {
	n, problems := Read([]byte(`{"a":[{"embeds":[{"color":"azul","title":"x"}],"components":[{"type":1,"components":[]}]}]}`), "regra")
	action := n.Get("a").Items(5)[0]
	action.Get("embeds").Embeds()
	action.Get("components").Components()
	var e *Error
	if !errors.As(problems(), &e) || len(e.Problems) != 2 || e.Problems[0].Path != "regra.a[0].embeds[0].color" || e.Problems[1].Path != "regra.a[0].components[0].components" {
		t.Fatalf("problemas = %v", problems())
	}
}

func TestMuteMentions(t *testing.T) {
	if got := MuteMentions("@all e a@b"); got != "@\u200ball e a@\u200bb" {
		t.Errorf("= %q", got)
	}
}
