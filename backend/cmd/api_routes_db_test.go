package main

import (
	"context"
	"net/http"
	"regexp"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/apiaccess"
	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/apidoc"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/google/uuid"
)

// A API pública contra o roteador de verdade: o que o main registra.

// neverOpen são as rotas que nenhuma credencial de API abre (contrato). Vale para
// as que já existem e para as que nascerem com o mesmo caminho.
var neverOpen = regexp.MustCompile(`^/(api/(` + strings.Join([]string{
	`auth/`, `admin/`, `creditos`, `palpites`, `apoio`, `natal/`, `calls`, `guest`, `comunicados`, `avisos`,
	`obs/`, `push/`, `ws/`, `reports`, `salinha/reports`, `moderation-notices`, `servers/:id/reports`, `servers/:id/conduta`,
	`tokens`, `oauth`, `mcp`, `bots/:botId/token`,
	`users/me/(password|email|username|delete|message-purge|saved-profiles)`,
	`servers/:id/owner$`, `attachments/:id/open`, `changelog/`, `xp-events`,
}, "|") + `)|rtc|updates/|ws$|mcp)`)

// closedMethods: rotas abertas para ler ou mudar que não abrem com este método.
var closedMethods = map[string]bool{
	"DELETE /api/servers/:id": true,
	"GET /api/users/me/email": true,
}

func TestDBTabelaDaAPIBateComORoteador(t *testing.T) {
	w := newAdultApp(t)
	registered := map[string]bool{}
	for _, r := range w.router.Routes() {
		path := strings.TrimSuffix(r.Path, "/")
		registered[r.Method+" "+path] = true
		if _, open := apiaccess.Lookup(r.Method, r.Path); open && (neverOpen.MatchString(path) || closedMethods[r.Method+" "+path]) {
			t.Errorf("%s %s nunca pode aceitar token de API", r.Method, r.Path)
		}
	}
	for _, r := range apiaccess.Routes() {
		if !registered[r.Method+" "+r.Path] {
			t.Errorf("a tabela tem %s %s, que não existe no roteador", r.Method, r.Path)
		}
		if neverOpen.MatchString(r.Path) {
			t.Errorf("a tabela abre %s %s, que nunca pode abrir", r.Method, r.Path)
		}
	}
	for _, r := range apidoc.OpenRoutes() {
		if !registered[r] {
			t.Errorf("a referência tem %s, que não existe no roteador", r)
		}
	}
}

// Toda rota fora da tabela recusa os três tipos, uma por uma, no servidor inteiro.
func TestDBRotaForaDaTabelaRecusaQualquerToken(t *testing.T) {
	w := newAdultApp(t)
	all := make([]string, len(apicredential.Scopes))
	for i, s := range apicredential.Scopes {
		all[i] = s.ID
	}
	token := w.issue(apicredential.New{Kind: authctx.Personal, UserID: w.ids["ana"], Name: "tudo", Scopes: all})
	for _, r := range w.router.Routes() {
		if _, open := apiaccess.Lookup(r.Method, r.Path); open || !strings.HasPrefix(r.Path, "/api/") || publicRoutes.MatchString(r.Path) {
			continue
		}
		path := regexp.MustCompile(`:\w+`).ReplaceAllString(r.Path, uuid.NewString())
		req, _ := http.NewRequest(r.Method, w.url+path, strings.NewReader("{}"))
		req.Header.Set("Authorization", "Bot "+token)
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != http.StatusForbidden && res.StatusCode != http.StatusUnauthorized {
			t.Errorf("%s %s = %d com token de API; quer 401 ou 403", r.Method, r.Path, res.StatusCode)
		}
	}
}

// publicRoutes não olham quem chama (arquivos por id impossível de adivinhar,
// login, prévia de convite, página de plugin no iframe, webhooks com segredo próprio). Rota nova sem login
// entra aqui de propósito, por quem a criou.
var publicRoutes = regexp.MustCompile(`^/api/(apoio/webhook/|app-sounds/|app-theme-images/|auth/|avisos/imagens/|bot-media/|bots/rules/schema$|changelog|creditos/webhook/|decorations/|emojis/|entrance-sounds/|event-banners/|exit-sounds/|external-images/|guest-invites/:id|interactions/:id/:token|invites/:id/(card|preview)|link-previews/image/|live-sounds/|mcp$|media/:|note-music/|plugin-pages/|poll-images/|profile-media/|proposal(-comment)?-media/:|role-icons/|server-profile-images/|soundboard/:|stickers/:|webhooks/:id/:token)`)

func (w *adultApp) issue(in apicredential.New) string {
	w.t.Helper()
	token, _, err := w.app.apiCredentials.Issue(context.Background(), in)
	if err != nil {
		w.t.Fatal(err)
	}
	return token
}

func TestDBTokenPessoalNoAppInteiro(t *testing.T) {
	w := newAdultApp(t)
	ctx := context.Background()
	channel := w.channel("papo", "text", false)
	w.tokens["ia"] = w.issue(apicredential.New{Kind: authctx.Personal, UserID: w.ids["ana"], Name: "ia",
		Scopes: []string{apicredential.ScopeProfileRead, apicredential.ScopeMessagesSend}})

	if r := w.must("ia", http.MethodGet, "/users/me", nil, http.StatusOK); strings.Contains(r.body, "@ex.com") || r.field("id") != w.ids["ana"] {
		t.Errorf("GET /users/me = %s", r.body)
	}
	if r := w.must("ia", http.MethodPost, "/channels/"+channel+"/messages", map[string]any{"content": "oi"}, http.StatusCreated); r.field("author_id") != w.ids["ana"] {
		t.Errorf("mensagem de %s", r.field("author_id"))
	}
	if r := w.must("ia", http.MethodGet, "/channels/"+channel+"/messages", nil, http.StatusForbidden); r.field("code") != "missing_scope" {
		t.Errorf("sem o escopo de ler: %s", r.body)
	}
	if r := w.must("ia", http.MethodPut, "/users/me/password", map[string]any{}, http.StatusForbidden); r.field("code") != "route_not_allowed" {
		t.Errorf("senha: %s", r.body)
	}
	// Rotas de visitante, o ticket do app e as de login opcional não conhecem o token.
	w.must("ia", http.MethodPost, "/ws/ticket", nil, http.StatusUnauthorized)
	w.must("ia", http.MethodGet, "/calls/"+uuid.NewString()+"/state", nil, http.StatusUnauthorized)

	// Suspender derruba na hora, sem esperar o cache.
	if _, err := w.app.authService.Suspend(ctx, w.ids["ana"]); err != nil {
		t.Fatal(err)
	}
	if r := w.must("ia", http.MethodGet, "/users/me", nil, http.StatusUnauthorized); r.field("code") != "token_invalid" {
		t.Errorf("suspensa: %s", r.body)
	}
	if _, err := w.app.authService.Reactivate(ctx, w.ids["ana"]); err != nil {
		t.Fatal(err)
	}
	// Suspender encerra as sessões, e o token pessoal vai junto.
	w.must("ia", http.MethodGet, "/users/me", nil, http.StatusUnauthorized)
}
