package main

import (
	"bytes"
	"log"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/previa"
)

// O Gate sai de PREVIA_DO_TIME e TECH_TEAM_USER_IDS uma vez só: as três
// ligações dividem o mesmo, e o nome desconhecido vira uma linha de log.
func TestPreviaDoTimeMontaUmaVezEAvisaDoDesconhecido(t *testing.T) {
	t.Setenv("PREVIA_DO_TIME", "creditos, loja ,rifas")
	t.Setenv("TECH_TEAM_USER_IDS", "ana")
	var buf bytes.Buffer
	log.SetOutput(&buf)
	t.Cleanup(func() { log.SetOutput(os.Stderr) })

	a := &app{}
	g := a.preview()
	if a.preview() != g {
		t.Fatal("o Gate tem que ser o mesmo nas três ligações")
	}
	visible := g.Visible(previa.Creditos)
	if visible == nil || !visible("ana") || visible("bia") {
		t.Fatal("créditos em prévia: só o time")
	}
	if g.Visible(previa.Palpites) != nil {
		t.Fatal("palpites fora da lista: todo mundo")
	}
	lines := strings.Split(strings.TrimSpace(buf.String()), "\n")
	if len(lines) != 1 || !strings.Contains(lines[0], "loja") || !strings.Contains(lines[0], "rifas") {
		t.Fatalf("log = %q", buf.String())
	}
}

func TestPreviaDoTimeVaziaNaoAvisa(t *testing.T) {
	t.Setenv("PREVIA_DO_TIME", "")
	var buf bytes.Buffer
	log.SetOutput(&buf)
	t.Cleanup(func() { log.SetOutput(os.Stderr) })
	if (&app{}).preview().Visible(previa.Creditos) != nil || buf.Len() != 0 {
		t.Fatalf("sem prévia: todo mundo e nenhum log (%q)", buf.String())
	}
}
