package apiaccess

import (
	"strings"
	"testing"

	"gin-quickstart/backend/internal/apicredential"
)

func TestTabelaBemFormada(t *testing.T) {
	seen := map[string]bool{}
	for _, r := range Routes() {
		key := r.Method + " " + r.Path
		if seen[key] {
			t.Errorf("%s está duas vezes", key)
		}
		seen[key] = true
		if r.Summary == "" || strings.HasSuffix(r.Path, "/") || !strings.HasPrefix(r.Path, "/api/") {
			t.Errorf("%s: sem resumo ou caminho fora do formato", key)
		}
		if !r.Bot && r.Scope == "" {
			t.Errorf("%s: ninguém pode usar", key)
		}
		if r.Scope != "" && !apicredential.ValidScope(r.Scope) {
			t.Errorf("%s: escopo %q não existe", key, r.Scope)
		}
	}
}

func TestLookupIgnoraABarraNoFimESoODaTabela(t *testing.T) {
	if _, ok := Lookup("GET", "/api/channels/:channelId/messages/"); !ok {
		t.Error("com barra no fim não achou")
	}
	for _, key := range [][2]string{{"POST", "/api/users/me/delete"}, {"GET", ""}, {"HEAD", "/api/servers"}} {
		if _, ok := Lookup(key[0], key[1]); ok {
			t.Errorf("%v está aberta", key)
		}
	}
}
