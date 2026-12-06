package palpite

import (
	"go/parser"
	"go/token"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

// A fronteira com o dinheiro (ADR 0086): o palpite move pontos só pela
// Wallet (ligada no cmd). Nenhum arquivo do pacote (fora os testes) importa
// o módulo de créditos nem um provedor de pagamento.
func TestPalpiteNaoImportaPagamento(t *testing.T) {
	forbidden := []string{"/internal/creditos", "/platform/stripe", "/platform/nowpayments"}
	files, err := filepath.Glob("*.go")
	if err != nil || len(files) == 0 {
		t.Fatalf("arquivos = %v, %v", files, err)
	}
	checked := 0
	for _, name := range files {
		if strings.HasSuffix(name, "_test.go") {
			continue
		}
		src, err := os.ReadFile(name)
		if err != nil {
			t.Fatal(err)
		}
		f, err := parser.ParseFile(token.NewFileSet(), name, src, parser.ImportsOnly)
		if err != nil {
			t.Fatal(err)
		}
		checked++
		for _, imp := range f.Imports {
			path, _ := strconv.Unquote(imp.Path.Value)
			for _, bad := range forbidden {
				if strings.Contains(path, bad) {
					t.Errorf("%s importa %s", name, path)
				}
			}
		}
	}
	if checked < 10 {
		t.Fatalf("só %d arquivos conferidos", checked)
	}
}
