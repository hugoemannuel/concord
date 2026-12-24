package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/platform/authctx"
)

// O OAuth e os tokens pessoais por HTTP, no app inteiro.

const (
	mcpBase       = "https://app.teste"
	testVerifier  = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
	testChallenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
)

func newMCPApp(t *testing.T) *adultApp {
	t.Setenv("APP_URL", mcpBase)
	t.Setenv("MCP_PUBLIC_URL", "")
	w := newAdultApp(t)
	t.Cleanup(func() { _, _ = w.db.Exec(context.Background(), `DELETE FROM oauth_clients WHERE name = 'IA de teste'`) })
	return w
}

// raw faz um pedido sem login e sem seguir redirecionamento.
func (w *adultApp) raw(method, path, contentType, body string) (*http.Response, string) {
	w.t.Helper()
	req, _ := http.NewRequest(method, w.url+path, strings.NewReader(body))
	req.Header.Set("Content-Type", contentType)
	client := &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res, err := client.Do(req)
	if err != nil {
		w.t.Fatal(err)
	}
	defer res.Body.Close()
	text, _ := io.ReadAll(res.Body)
	return res, string(text)
}

func (w *adultApp) form(path string, values url.Values) (int, map[string]any) {
	w.t.Helper()
	res, body := w.raw(http.MethodPost, path, "application/x-www-form-urlencoded", values.Encode())
	if res.Header.Get("Cache-Control") != "no-store" {
		w.t.Errorf("%s sem no-store", path)
	}
	var m map[string]any
	_ = json.Unmarshal([]byte(body), &m)
	return res.StatusCode, m
}

// link registra um programa, autoriza pela conta de who e devolve os tokens.
func (w *adultApp) link(who, scope string) map[string]any {
	w.t.Helper()
	res, body := w.raw(http.MethodPost, "/oauth/register", "application/json", `{"client_name":"IA de teste","redirect_uris":["http://127.0.0.1:1/cb"]}`)
	if res.StatusCode != http.StatusCreated {
		w.t.Fatalf("registro = %d %s", res.StatusCode, body)
	}
	id := reply{0, body}.field("client_id")
	ask := map[string]any{"response_type": "code", "client_id": id, "redirect_uri": "http://127.0.0.1:4567/cb", "scope": scope, "state": "s1",
		"code_challenge": testChallenge, "code_challenge_method": "S256", "resource": mcpBase + "/mcp"}
	if r := w.must(who, http.MethodPost, "/oauth/authorization", ask, http.StatusOK); !strings.Contains(r.body, `"kind":"loopback"`) {
		w.t.Errorf("proposta = %s", r.body)
	}
	ask["approve"], ask["granted"] = true, strings.Fields(scope)
	to, _ := url.Parse(w.must(who, http.MethodPost, "/oauth/authorization/decision", ask, http.StatusOK).field("redirect_to"))
	status, tokens := w.form("/oauth/token", url.Values{"grant_type": {"authorization_code"}, "client_id": {id}, "code": {to.Query().Get("code")},
		"redirect_uri": {"http://127.0.0.1:4567/cb"}, "code_verifier": {testVerifier}, "resource": {mcpBase + "/mcp"}})
	if status != http.StatusOK {
		w.t.Fatalf("troca = %d %v", status, tokens)
	}
	tokens["client_id"] = id
	return tokens
}

func TestDBMetadadosDoOAuth(t *testing.T) {
	w := newMCPApp(t)
	_, body := w.raw(http.MethodGet, "/.well-known/oauth-authorization-server", "", "")
	for _, want := range []string{`"issuer":"https://app.teste"`, `"code_challenge_methods_supported":["S256"]`, `"client_id_metadata_document_supported":true`, `"authorization_response_iss_parameter_supported":true`, `"registration_endpoint":"https://app.teste/oauth/register"`} {
		if !strings.Contains(body, want) {
			t.Errorf("falta %s em %s", want, body)
		}
	}
	for path, resource := range map[string]string{"": "/mcp", "/mcp": "/mcp", "/api/mcp": "/api/mcp"} {
		if _, body := w.raw(http.MethodGet, "/.well-known/oauth-protected-resource"+path, "", ""); !strings.Contains(body, `"resource":"`+mcpBase+resource+`"`) {
			t.Errorf("%q: %s", path, body)
		}
	}
	res, _ := w.raw(http.MethodGet, "/oauth/authorize?client_id=x&state=a%26b&redirect_uri=https%3A%2F%2Fladrao.com&next=https%3A%2F%2Fladrao.com", "", "")
	if to := res.Header.Get("Location"); res.StatusCode != http.StatusFound || to != mcpBase+"/autorizar?client_id=x&redirect_uri=https%3A%2F%2Fladrao.com&state=a%26b" {
		t.Errorf("authorize = %d %s", res.StatusCode, to)
	}
}

func TestDBOAuthPorHTTP(t *testing.T) {
	w := newMCPApp(t)
	tokens := w.link("ana", "perfil.ler")
	w.tokens["ia"] = tokens["access_token"].(string)
	if r := w.must("ia", http.MethodGet, "/users/me", nil, http.StatusOK); r.field("id") != w.ids["ana"] {
		t.Errorf("users/me = %s", r.body)
	}
	// Um acesso não autoriza outro, não vê as ligações e não cria token.
	for _, r := range [][2]string{{http.MethodPost, "/oauth/authorization"}, {http.MethodPost, "/oauth/authorization/decision"}, {http.MethodGet, "/oauth/connections"}, {http.MethodGet, "/tokens"}, {http.MethodPost, "/tokens"}} {
		w.must("ia", r[0], r[1], map[string]any{}, http.StatusForbidden)
	}
	renew := url.Values{"grant_type": {"refresh_token"}, "client_id": {tokens["client_id"].(string)}, "refresh_token": {tokens["refresh_token"].(string)}}
	if status, m := w.form("/oauth/token?"+renew.Encode(), url.Values{}); status != http.StatusBadRequest {
		t.Errorf("token pela URL = %d %v", status, m)
	}
	if status, _ := w.form("/oauth/token", url.Values{"grant_type": {"refresh_token", "refresh_token"}}); status != http.StatusBadRequest {
		t.Errorf("campo repetido = %d", status)
	}
	if res, _ := w.raw(http.MethodPost, "/oauth/token", "application/json", "{}"); res.StatusCode != http.StatusBadRequest {
		t.Errorf("JSON na troca = %d", res.StatusCode)
	}
	if res, _ := w.raw(http.MethodPost, "/oauth/register", "application/json", `{"client_name":"`+strings.Repeat("a", 70<<10)+`"}`); res.StatusCode != http.StatusBadRequest {
		t.Errorf("registro gigante = %d", res.StatusCode)
	}
	if status, m := w.form("/oauth/token", renew); status != http.StatusOK {
		t.Fatalf("renovar = %d %v", status, m)
	}
	list := w.must("ana", http.MethodGet, "/oauth/connections", nil, http.StatusOK)
	var out struct {
		MCPURL      string `json:"mcp_url"`
		Connections []struct{ ID string }
	}
	if err := json.Unmarshal([]byte(list.body), &out); err != nil || out.MCPURL != mcpBase+"/mcp" || len(out.Connections) != 1 {
		t.Fatalf("ligações = %s", list.body)
	}
	w.must("bia", http.MethodDelete, "/oauth/connections/"+out.Connections[0].ID, nil, http.StatusNotFound)
	w.must("ana", http.MethodDelete, "/oauth/connections/"+out.Connections[0].ID, nil, http.StatusNoContent)
	w.must("ia", http.MethodGet, "/users/me", nil, http.StatusUnauthorized)

	// Suspender derruba as ligações na hora, e a renovação também.
	tokens = w.link("bia", "perfil.ler")
	w.tokens["ia"] = tokens["access_token"].(string)
	if _, err := w.app.authService.Suspend(t.Context(), w.ids["bia"]); err != nil {
		t.Fatal(err)
	}
	w.must("ia", http.MethodGet, "/users/me", nil, http.StatusUnauthorized)
	renew.Set("refresh_token", tokens["refresh_token"].(string))
	renew.Set("client_id", tokens["client_id"].(string))
	if status, m := w.form("/oauth/token", renew); status != http.StatusBadRequest || m["error"] != "invalid_grant" {
		t.Errorf("suspensa renovou: %d %v", status, m)
	}
}

func TestDBPedidoRuimPorHTTP(t *testing.T) {
	w := newMCPApp(t)
	r := w.must("ana", http.MethodPost, "/oauth/authorization", map[string]any{"client_id": "salinha_nada", "redirect_uri": "https://ladrao.com"}, http.StatusBadRequest)
	if r.field("code") != "invalid_client" || r.field("redirect_to") != "" {
		t.Errorf("programa desconhecido = %s", r.body)
	}
	if status, m := w.form("/oauth/revoke", url.Values{"token": {"so_nada"}}); status != http.StatusOK {
		t.Errorf("revogar o que não existe = %d %v", status, m)
	}
}

func TestDBTokensPessoais(t *testing.T) {
	w := newMCPApp(t)
	created := w.must("ana", http.MethodPost, "/tokens", map[string]any{"name": "casa", "scopes": []string{"perfil.ler"}, "expires_in_days": 30}, http.StatusCreated)
	var out struct {
		Token      string
		Credential struct {
			ID        string
			ExpiresAt string `json:"expires_at"`
		}
	}
	if err := json.Unmarshal([]byte(created.body), &out); err != nil || !strings.HasPrefix(out.Token, "sp_") || out.Credential.ExpiresAt == "" {
		t.Fatalf("criado = %s", created.body)
	}
	w.tokens["pessoal"] = out.Token
	w.must("pessoal", http.MethodGet, "/users/me", nil, http.StatusOK)
	if list := w.must("ana", http.MethodGet, "/tokens", nil, http.StatusOK); strings.Contains(list.body, out.Token) || !strings.Contains(list.body, `"casa"`) || !strings.Contains(list.body, "mensagens.enviar") {
		t.Errorf("lista = %s", list.body)
	}
	for name, body := range map[string]map[string]any{
		"sem escopo": {"name": "x"}, "escopo inventado": {"name": "x", "scopes": []string{"tudo"}}, "sem nome": {"scopes": []string{"perfil.ler"}},
		"validade negativa": {"name": "x", "scopes": []string{"perfil.ler"}, "expires_in_days": -1}, "validade enorme": {"name": "x", "scopes": []string{"perfil.ler"}, "expires_in_days": 5000},
	} {
		if r := w.call("ana", http.MethodPost, "/tokens", body); r.status != http.StatusBadRequest {
			t.Errorf("%s = %d %s", name, r.status, r.body)
		}
	}
	w.must("bia", http.MethodDelete, "/tokens/"+out.Credential.ID, nil, http.StatusNotFound)
	w.must("ana", http.MethodDelete, "/tokens/"+out.Credential.ID, nil, http.StatusNoContent)
	w.must("pessoal", http.MethodGet, "/users/me", nil, http.StatusUnauthorized)
	if _, _, err := w.app.apiCredentials.Issue(t.Context(), apicredential.New{Kind: authctx.Personal, UserID: w.ids["ana"], Name: "x", Scopes: []string{"perfil.ler"}}); err != nil {
		t.Fatal(err)
	}
	if list := w.must("bia", http.MethodGet, "/tokens", nil, http.StatusOK); !strings.Contains(list.body, `"tokens":[]`) {
		t.Errorf("a outra conta vê: %s", list.body)
	}
}
