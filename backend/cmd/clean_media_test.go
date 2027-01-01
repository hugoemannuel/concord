package main

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/google/uuid"
)

func TestCleanMediaContaEDepoisLimpa(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, uuid.NewString())
	photo := "\xff\xd8\xff\xe1\x00\x17GPSLatitude: -23,5505\xff\xda\x00\x02pixels\xff\xd9"
	if err := os.WriteFile(path, []byte(photo), 0o640); err != nil {
		t.Fatal(err)
	}
	run := func(args ...string) string {
		t.Helper()
		var out bytes.Buffer
		if done, err := offline(append([]string{"servidor", "clean-media"}, args...), &out); !done || err != nil {
			t.Fatalf("%v: %v, %v", args, done, err)
		}
		if strings.Contains(out.String(), "23,5505") || strings.Contains(out.String(), filepath.Base(path)) {
			t.Errorf("a saída mostra o lugar ou o arquivo: %s", out.String())
		}
		return strings.Join(strings.Fields(out.String()), " ")
	}

	if got := run(dir); !strings.Contains(got, "jpeg 1 1 1 Só contei") {
		t.Errorf("contagem: %s", got)
	}
	if data, _ := os.ReadFile(path); string(data) != photo {
		t.Fatal("contar mudou o arquivo")
	}
	if got := run("--apply", dir); !strings.Contains(got, "jpeg 1 1 1 Limpo.") {
		t.Errorf("limpeza: %s", got)
	}
	if data, _ := os.ReadFile(path); len(data) != len(photo) || strings.Contains(string(data), "GPS") || !strings.Contains(string(data), "pixels") {
		t.Errorf("ficou %q", data)
	}
	if got := run(dir); !strings.Contains(got, "jpeg 1 0 0") {
		t.Errorf("depois de limpar: %s", got)
	}
}

func TestCleanMediaRecusaPedidoErrado(t *testing.T) {
	for _, args := range [][]string{nil, {"--apply"}, {"--limpar", "x"}, {"--aplicar"}, {"a", "b"}, {""}, {filepath.Join(t.TempDir(), "nao-existe")}} {
		if done, err := offline(append([]string{"servidor", "clean-media"}, args...), &bytes.Buffer{}); !done || err == nil {
			t.Errorf("%q passou", args)
		}
	}
}
