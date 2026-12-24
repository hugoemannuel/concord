package oauth

import (
	"errors"
	"strings"
	"testing"
)

func TestCheckRedirectURI(t *testing.T) {
	good := []string{
		"https://claude.ai/api/mcp/auth_callback", "https://exemplo.com:8443/cb?x=1", "http://127.0.0.1:3000/cb", "http://[::1]:9/cb",
		"http://localhost/cb", "cursor://anysphere.cursor-mcp/oauth/callback", "vscode://vscode.github-authentication/x", "com.exemplo.app:/cb",
	}
	for _, uri := range good {
		if err := checkRedirectURI(uri); err != nil {
			t.Errorf("%s recusada: %v", uri, err)
		}
	}
	bad := map[string]string{
		"vazia": "", "relativa": "/cb", "sem esquema": "exemplo.com/cb", "http de fora": "http://exemplo.com/cb",
		"loopback de mentira": "http://localhost.exemplo.com/cb", "javascript": "javascript:alert(1)", "data": "data:text/html,oi",
		"arquivo": "file:///etc/passwd", "o próprio app": "salinha://autorizar", "esquema desconhecido": "qualquer://x/y",
		"fragmento": "https://exemplo.com/cb#x", "fragmento vazio": "https://exemplo.com/cb#", "usuário na URL": "https://claude.ai@exemplo.com/cb",
		"sem host": "https:///cb", "quebra de linha": "https://exemplo.com/cb\r\nX: y", "contrabarra": `https://exemplo.com\@claude.ai/cb`,
		"espaço": "https://exemplo.com/a b", "enorme": "https://exemplo.com/" + strings.Repeat("a", 2100),
	}
	for name, uri := range bad {
		if err := checkRedirectURI(uri); !errors.Is(err, ErrInvalidRedirect) {
			t.Errorf("%s: %q aceita (%v)", name, uri, err)
		}
	}
}

func TestMatchRedirectURI(t *testing.T) {
	registered := []string{"https://exemplo.com/cb", "http://127.0.0.1:3000/cb", "http://localhost/cb?a=1"}
	for uri, want := range map[string]bool{
		"https://exemplo.com/cb": true, "http://127.0.0.1:51234/cb": true, "http://127.0.0.1/cb": true, "http://localhost:9/cb?a=1": true,
		"https://exemplo.com/cb/": false, "https://exemplo.com/cb?x=1": false, "https://exemplo.com/CB": false, "https://EXEMPLO.com/cb": false,
		"https://exemplo.com:444/cb": false, "https://exemplo.com/cb/../x": false, "https://sub.exemplo.com/cb": false,
		"http://127.0.0.1:3000/outro": false, "http://localhost:3000/cb": false, "http://[::1]:3000/cb": false, "https://127.0.0.1:3000/cb": false, "": false,
	} {
		if got := matchRedirectURI(registered, uri); got != want {
			t.Errorf("matchRedirectURI(%q) = %v", uri, got)
		}
	}
}

func TestDescribeRedirect(t *testing.T) {
	for uri, want := range map[string]Redirect{
		"https://claude.ai/cb":                {Host: "claude.ai", Kind: RedirectWeb},
		"http://localhost:3118/callback":      {Host: "localhost:3118", Kind: RedirectLoopback},
		"cursor://anysphere.cursor-mcp/oauth": {Host: "cursor", Kind: RedirectApp},
	} {
		if got := describeRedirect(uri); got != want {
			t.Errorf("describeRedirect(%q) = %+v", uri, got)
		}
	}
}

// O par do apêndice B da RFC 7636.
const (
	rfcVerifier  = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
	rfcChallenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
)

func TestPKCE(t *testing.T) {
	if !verifyPKCE(rfcChallenge, rfcVerifier) {
		t.Error("o par da RFC 7636 não passou")
	}
	for name, verifier := range map[string]string{
		"vazio": "", "outro": strings.Repeat("a", 43), "o próprio desafio (plain)": rfcChallenge, "curto": rfcVerifier[:42],
		"comprido": strings.Repeat("a", 129), "letra proibida": rfcVerifier[:42] + "!",
	} {
		if verifyPKCE(rfcChallenge, verifier) {
			t.Errorf("%s passou", name)
		}
	}
	for challenge, want := range map[string]bool{rfcChallenge: true, "": false, "curto": false, rfcChallenge + "a": false, rfcChallenge[:42] + "+": false} {
		if got := validChallenge(challenge); got != want {
			t.Errorf("validChallenge(%q) = %v", challenge, got)
		}
	}
}

func TestResource(t *testing.T) {
	cfg := Config{Issuer: "https://app.exemplo.com", AppURL: "https://app.exemplo.com"}
	for in, want := range map[string]string{
		"": "https://app.exemplo.com/mcp", "https://app.exemplo.com/mcp": "https://app.exemplo.com/mcp", "HTTPS://App.Exemplo.com/mcp/": "https://app.exemplo.com/mcp",
		"https://app.exemplo.com": "https://app.exemplo.com/mcp", "https://app.exemplo.com/api/mcp": "https://app.exemplo.com/api/mcp",
	} {
		if got, ok := cfg.resource(in); !ok || got != want {
			t.Errorf("resource(%q) = %q, %v", in, got, ok)
		}
	}
	for _, in := range []string{"https://outro.com/mcp", "http://app.exemplo.com/mcp", "https://app.exemplo.com/mcp#x", "https://app.exemplo.com/mcp?x", "https://app.exemplo.com/MCP",
		"https://app.exemplo.com/api", "https://app.exemplo.com:444/mcp", "app.exemplo.com/mcp", "https://u@app.exemplo.com/mcp", "https://app.exemplo.com/mcp/x"} {
		if got, ok := cfg.resource(in); ok {
			t.Errorf("resource(%q) aceita como %q", in, got)
		}
	}
}

func TestRequestedScopes(t *testing.T) {
	all, err := requestedScopes("")
	if err != nil || len(all) != 9 {
		t.Fatalf("sem scope: %v, %v", all, err)
	}
	got, err := requestedScopes("mensagens.enviar offline_access perfil.ler perfil.ler inventado")
	if err != nil || strings.Join(got, " ") != "perfil.ler mensagens.enviar" {
		t.Errorf("scopes = %v, %v", got, err)
	}
	if _, err := requestedScopes("inventado"); !errors.Is(err, errScope) {
		t.Errorf("só desconhecido: %v", err)
	}
	if got, err := requestedScopes("offline_access"); err != nil || len(got) != 9 {
		t.Errorf("só offline_access: %v, %v", got, err)
	}
}

func TestCleanClientName(t *testing.T) {
	for in, want := range map[string]string{
		"  Claude  Code ": "Claude Code", "": "Programa sem nome", "Cla\u202eude\n": "Claude", strings.Repeat("a", 80): strings.Repeat("a", 60),
	} {
		if got := cleanClientName(in); got != want {
			t.Errorf("cleanClientName(%q) = %q", in, got)
		}
	}
}
