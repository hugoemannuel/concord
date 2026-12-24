package botrules

import (
	"slices"
	"strings"
	"testing"
)

func fill(t *testing.T, text string) string {
	t.Helper()
	pieces, err := parseTemplate(text)
	if err != nil {
		t.Fatalf("%q: %v", text, err)
	}
	return expand(pieces, func(p piece) string { return "<" + p.name + ":" + p.arg + ">" })
}

func TestTextoComVariaveis(t *testing.T) {
	for text, want := range map[string]string{
		"":                                                          "",
		"sem nada":                                                  "sem nada",
		"Oi, {usuario}!":                                            "Oi, <usuario:>!",
		"{usuario.nome}{servidor}":                                  "<usuario.nome:><servidor:>",
		"{opcao.premio}":                                            "<opcao:premio>",
		"{contador:Pontos-1}":                                       "<contador:pontos-1>",
		"{numero:7-7}":                                              "7",
		"{aleatorio:{usuario}}":                                     "<usuario:>",
		"{aleatorio:{aleatorio:a|a}|a}":                             "a",
		"chave { solta }":                                           "chave { solta }",
		"{ usuario }":                                               "{ usuario }",
		"sem fechar {usuario":                                       "sem fechar {usuario",
		`{"json": 1}`:                                               `{"json": 1}`,
		"{ {usuario}" /* a chave solta não atrapalha a variável */ : "{ <usuario:>",
		"a } b {servidor.membros}, tá?":                             "a } b <servidor.membros:>, tá?",
		"{membro.aleatorio} e {canal}":                              "<membro.aleatorio:> e <canal:>",
		"{mensagem}":                                                "<mensagem:>",
	} {
		if got := fill(t, text); got != want {
			t.Errorf("%q = %q; quero %q", text, got, want)
		}
	}
}

func TestVariavelQueNaoExiste(t *testing.T) {
	for _, text := range []string{"{user}", "{usuario.idade}", "{contador:}", "{contador:a b}", "{numero:9-1}", "{numero:x}", "{aleatorio:a|{foo}}", "{usuario:1}",
		"{aleatorio:{aleatorio:{aleatorio:{aleatorio:a}}}}"} {
		if _, err := parseTemplate(text); err == nil {
			t.Errorf("%q passou", text)
		}
	}
	if _, err := parseTemplate("{user}"); !strings.Contains(err.Error(), "{usuario}") {
		t.Errorf("o erro não ensina: %v", err)
	}
}

func TestAleatorioPassaPorTodas(t *testing.T) {
	seen := map[string]bool{}
	for range 300 {
		seen[fill(t, "{aleatorio:a|b|{numero:1-2}}")] = true
	}
	var keys []string
	for k := range seen {
		keys = append(keys, k)
	}
	slices.Sort(keys)
	if strings.Join(keys, "") != "12ab" {
		t.Errorf("saíram %v", keys)
	}
}
