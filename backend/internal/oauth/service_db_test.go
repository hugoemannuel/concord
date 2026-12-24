package oauth

import (
	"context"
	"errors"
	"net/url"
	"os"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// O fluxo inteiro e os ataques contra um Postgres de verdade (TEST_DATABASE_URL).
type world struct {
	t     *testing.T
	db    *pgxpool.Pool
	svc   *Service
	creds *apicredential.Service
	fetch *fakeFetch
	user  string
}

func newWorld(t *testing.T) *world {
	t.Helper()
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	db, err := database.Connect(dsn)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	w := &world{t: t, db: db, creds: apicredential.NewService(apicredential.NewRepository(db)), user: uuid.NewString()}
	w.fetch = &fakeFetch{bodies: map[string]string{claudeID: document(claudeID, "Claude", "https://claude.ai/cb")}}
	w.svc = NewService(Config{Issuer: "https://app.ex.com", AppURL: "https://app.ex.com"}, NewRepository(db), w.creds, w.fetch)
	w.exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, 'Ana', $2::text || '@ex.com', 'x')`, w.user, "o"+w.user[:12])
	t.Cleanup(func() { w.exec(`DELETE FROM users WHERE id = $1`, w.user) })
	return w
}

func (w *world) exec(sql string, args ...any) {
	w.t.Helper()
	if _, err := w.db.Exec(context.Background(), sql, args...); err != nil {
		w.t.Fatalf("%s: %v", sql, err)
	}
}

func goodRequest() AuthorizeRequest {
	return AuthorizeRequest{ResponseType: "code", ClientID: claudeID, RedirectURI: "https://claude.ai/cb", Scope: "perfil.ler mensagens.ler",
		State: "e&1", CodeChallenge: rfcChallenge, CodeChallengeMethod: "S256", Resource: "https://app.ex.com/mcp"}
}

// approve autoriza tudo o que o pedido traz e devolve o código.
func (w *world) approve(req AuthorizeRequest) string {
	w.t.Helper()
	to, err := w.svc.Approve(context.Background(), w.user, req, strings.Fields(req.Scope))
	if err != nil {
		w.t.Fatal(err)
	}
	u, _ := url.Parse(to)
	return u.Query().Get("code")
}

func exchangeOf(code string) TokenRequest {
	return TokenRequest{GrantType: "authorization_code", ClientID: claudeID, Code: code, RedirectURI: "https://claude.ai/cb", CodeVerifier: rfcVerifier, Resource: "https://app.ex.com/mcp"}
}

func (w *world) connect() Tokens {
	w.t.Helper()
	tokens, err := w.svc.Token(context.Background(), exchangeOf(w.approve(goodRequest())))
	if err != nil {
		w.t.Fatal(err)
	}
	return tokens
}

func (w *world) refresh(token string) (Tokens, error) {
	return w.svc.Token(context.Background(), TokenRequest{GrantType: "refresh_token", ClientID: claudeID, RefreshToken: token})
}

func (w *world) works(access string) bool {
	_, err := w.creds.Resolve(context.Background(), access)
	return err == nil
}

func codeOf(err error) string {
	var tokenErr *TokenError
	var requestErr *RequestError
	switch {
	case errors.As(err, &tokenErr):
		return tokenErr.Code
	case errors.As(err, &requestErr):
		return requestErr.Code
	case err != nil:
		return err.Error()
	}
	return ""
}

func TestDBFluxoInteiro(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	p, err := w.svc.Describe(ctx, goodRequest())
	if err != nil || p.Client.Name != "Claude" || p.Client.Host != "claude.ai" || p.Redirect.Host != "claude.ai" || len(p.Scopes) != 2 {
		t.Fatalf("proposta = %+v, %v", p, err)
	}
	// A pessoa desmarcou uma permissão.
	to, err := w.svc.Approve(ctx, w.user, goodRequest(), []string{"perfil.ler"})
	u, _ := url.Parse(to)
	if err != nil || u.Host != "claude.ai" || u.Query().Get("state") != "e&1" || u.Query().Get("iss") != "https://app.ex.com" {
		t.Fatalf("volta = %s, %v", to, err)
	}
	tokens, err := w.svc.Token(ctx, exchangeOf(u.Query().Get("code")))
	if err != nil || tokens.Scope != "perfil.ler" || tokens.ExpiresIn != 3600 || tokens.TokenType != "Bearer" {
		t.Fatalf("tokens = %+v, %v", tokens, err)
	}
	cred, err := w.creds.Resolve(ctx, tokens.AccessToken)
	if err != nil || cred.UserID != w.user || len(cred.Scopes) != 1 || cred.ClientID == nil || *cred.ClientID != claudeID {
		t.Fatalf("credencial = %+v, %v", cred, err)
	}
	again, err := w.refresh(tokens.RefreshToken)
	if err != nil || again.RefreshToken == tokens.RefreshToken || !w.works(again.AccessToken) || again.Scope != "perfil.ler" {
		t.Fatalf("renovação = %+v, %v", again, err)
	}
	list, err := w.svc.Connections(ctx, w.user)
	if err != nil || len(list) != 1 || list[0].ClientName != "Claude" || list[0].ClientHost != "claude.ai" || list[0].LastUsedAt.IsZero() {
		t.Fatalf("ligações = %+v, %v", list, err)
	}
	if err := w.svc.Disconnect(ctx, uuid.NewString(), list[0].ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("outra pessoa desligou: %v", err)
	}
	if err := w.svc.Disconnect(ctx, w.user, list[0].ID); err != nil {
		t.Fatal(err)
	}
	if w.works(again.AccessToken) || w.works(tokens.AccessToken) {
		t.Error("desligada, e o token ainda vale")
	}
	if _, err := w.refresh(again.RefreshToken); codeOf(err) != "invalid_grant" {
		t.Errorf("renovou depois de desligar: %v", err)
	}
}

func TestDBPedidoRuimNaoRedireciona(t *testing.T) {
	w := newWorld(t)
	for name, tc := range map[string]struct {
		change func(*AuthorizeRequest)
		code   string
		back   bool
	}{
		"programa desconhecido": {func(r *AuthorizeRequest) { r.ClientID = "salinha_nada" }, "invalid_client", false},
		"ficha fora do ar":      {func(r *AuthorizeRequest) { r.ClientID = "https://caiu.com/f" }, "client_unavailable", false},
		"volta não registrada":  {func(r *AuthorizeRequest) { r.RedirectURI = "https://ladrao.com/cb" }, "invalid_redirect_uri", false},
		"volta parecida":        {func(r *AuthorizeRequest) { r.RedirectURI = "https://claude.ai/cb/../x" }, "invalid_redirect_uri", false},
		"sem volta":             {func(r *AuthorizeRequest) { r.RedirectURI = "" }, "invalid_redirect_uri", false},
		"token direto":          {func(r *AuthorizeRequest) { r.ResponseType = "token" }, "unsupported_response_type", true},
		"sem PKCE":              {func(r *AuthorizeRequest) { r.CodeChallenge, r.CodeChallengeMethod = "", "" }, "invalid_request", true},
		"PKCE plain":            {func(r *AuthorizeRequest) { r.CodeChallengeMethod = "plain" }, "invalid_request", true},
		"PKCE sem método":       {func(r *AuthorizeRequest) { r.CodeChallengeMethod = "" }, "invalid_request", true},
		"outra audiência":       {func(r *AuthorizeRequest) { r.Resource = "https://outro.com/mcp" }, "invalid_target", true},
		"escopo inventado":      {func(r *AuthorizeRequest) { r.Scope = "tudo" }, "invalid_scope", true},
		"state enorme":          {func(r *AuthorizeRequest) { r.State = strings.Repeat("a", maxState+1) }, "invalid_request", true},
	} {
		t.Run(name, func(t *testing.T) {
			req := goodRequest()
			tc.change(&req)
			var refusal *RequestError
			if _, err := w.svc.Describe(context.Background(), req); !errors.As(err, &refusal) || refusal.Code != tc.code || (refusal.RedirectTo != "") != tc.back {
				t.Fatalf("Describe = %+v (%v)", refusal, err)
			}
			if tc.back && (!strings.HasPrefix(refusal.RedirectTo, "https://claude.ai/cb?error="+tc.code) || !strings.Contains(refusal.RedirectTo, "iss=")) {
				t.Errorf("volta = %s", refusal.RedirectTo)
			}
			// A decisão confere tudo de novo: quem pula a tela não ganha nada.
			if _, err := w.svc.Approve(context.Background(), w.user, req, []string{"perfil.ler"}); codeOf(err) != tc.code {
				t.Errorf("Approve = %v", err)
			}
			if _, err := w.svc.Deny(context.Background(), req); codeOf(err) != tc.code {
				t.Errorf("Deny = %v", err)
			}
		})
	}
	for name, scopes := range map[string][]string{"nenhum": nil, "mais do que pediu": {"perfil.ler", "bots.gerenciar"}} {
		if _, err := w.svc.Approve(context.Background(), w.user, goodRequest(), scopes); codeOf(err) != "invalid_scope" {
			t.Errorf("escopos, %s: %v", name, err)
		}
	}
	to, err := w.svc.Deny(context.Background(), goodRequest())
	if err != nil || !strings.HasPrefix(to, "https://claude.ai/cb?error=access_denied&") {
		t.Errorf("negar = %s, %v", to, err)
	}
}

func TestDBCodigoRoubadoNaoServe(t *testing.T) {
	w := newWorld(t)
	code := w.approve(goodRequest())
	for name, change := range map[string]func(*TokenRequest){
		"sem verificador":   func(r *TokenRequest) { r.CodeVerifier = "" },
		"outro verificador": func(r *TokenRequest) { r.CodeVerifier = strings.Repeat("a", 43) },
		"outro programa":    func(r *TokenRequest) { r.ClientID = "https://ladrao.com/f" },
		"outra volta":       func(r *TokenRequest) { r.RedirectURI = "https://claude.ai/cb2" },
		"sem volta":         func(r *TokenRequest) { r.RedirectURI = "" },
		"código inventado":  func(r *TokenRequest) { r.Code = "oc_nada" },
	} {
		req := exchangeOf(code)
		change(&req)
		if _, err := w.svc.Token(context.Background(), req); codeOf(err) != "invalid_grant" {
			t.Errorf("%s: %v", name, err)
		}
	}
	req := exchangeOf(code)
	req.Resource = "https://app.ex.com/api/mcp"
	if _, err := w.svc.Token(context.Background(), req); codeOf(err) != "invalid_target" {
		t.Errorf("outra audiência: %v", err)
	}
	// As tentativas não gastaram o código de quem é dono.
	if _, err := w.svc.Token(context.Background(), exchangeOf(code)); err != nil {
		t.Errorf("dono: %v", err)
	}
}

func TestDBCodigoUsadoDuasVezesDerrubaALigacao(t *testing.T) {
	w := newWorld(t)
	code := w.approve(goodRequest())
	tokens, err := w.svc.Token(context.Background(), exchangeOf(code))
	if err != nil || !w.works(tokens.AccessToken) {
		t.Fatal(err)
	}
	if _, err := w.svc.Token(context.Background(), exchangeOf(code)); codeOf(err) != "invalid_grant" {
		t.Errorf("segunda troca: %v", err)
	}
	if w.works(tokens.AccessToken) {
		t.Error("o token da primeira troca ainda vale")
	}
	if _, err := w.refresh(tokens.RefreshToken); codeOf(err) != "invalid_grant" {
		t.Errorf("a renovação ainda vale: %v", err)
	}
}

func TestDBCodigoVencido(t *testing.T) {
	w := newWorld(t)
	code := w.approve(goodRequest())
	w.exec(`UPDATE oauth_codes SET expires_at = now() WHERE user_id = $1`, w.user)
	if _, err := w.svc.Token(context.Background(), exchangeOf(code)); codeOf(err) != "invalid_grant" {
		t.Errorf("código vencido: %v", err)
	}
}

func TestDBRenovacaoRepetidaDerrubaAFamilia(t *testing.T) {
	w := newWorld(t)
	first := w.connect()
	other := w.connect()
	second, err := w.refresh(first.RefreshToken)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := w.refresh(first.RefreshToken); codeOf(err) != "invalid_grant" {
		t.Errorf("renovação repetida: %v", err)
	}
	if w.works(first.AccessToken) || w.works(second.AccessToken) {
		t.Error("a família não caiu")
	}
	if _, err := w.refresh(second.RefreshToken); codeOf(err) != "invalid_grant" {
		t.Errorf("a renovação nova ainda vale: %v", err)
	}
	if !w.works(other.AccessToken) {
		t.Error("outra ligação do mesmo programa caiu junto")
	}
}

func TestDBRenovacaoRecusa(t *testing.T) {
	w := newWorld(t)
	tokens := w.connect()
	base := TokenRequest{GrantType: "refresh_token", ClientID: claudeID, RefreshToken: tokens.RefreshToken}
	for name, tc := range map[string]struct {
		change func(*TokenRequest)
		code   string
	}{
		"outro programa":  {func(r *TokenRequest) { r.ClientID = "https://ladrao.com/f" }, "invalid_grant"},
		"sem programa":    {func(r *TokenRequest) { r.ClientID = "" }, "invalid_request"},
		"escopo a mais":   {func(r *TokenRequest) { r.Scope = "perfil.ler bots.gerenciar" }, "invalid_scope"},
		"outra audiência": {func(r *TokenRequest) { r.Resource = "https://outro.com/mcp" }, "invalid_target"},
		"token de acesso": {func(r *TokenRequest) { r.RefreshToken = tokens.AccessToken }, "invalid_grant"},
		"outro tipo":      {func(r *TokenRequest) { r.GrantType = "password" }, "unsupported_grant_type"},
	} {
		req := base
		tc.change(&req)
		if _, err := w.svc.Token(context.Background(), req); codeOf(err) != tc.code {
			t.Errorf("%s: %v", name, err)
		}
	}
	base.Scope = "perfil.ler"
	narrow, err := w.svc.Token(context.Background(), base)
	if err != nil || narrow.Scope != "perfil.ler" {
		t.Fatalf("menos escopos: %+v, %v", narrow, err)
	}
	// A ligação continua com os escopos que a pessoa deu.
	if full, err := w.refresh(narrow.RefreshToken); err != nil || full.Scope != "perfil.ler mensagens.ler" {
		t.Errorf("depois: %+v, %v", full, err)
	}
}

func TestDBLigacaoCaiComAConta(t *testing.T) {
	for name, sql := range map[string]string{
		"encerrou as sessões": `UPDATE users SET token_version = token_version + 1 WHERE id = $1`,
		"suspensa":            `UPDATE users SET suspended_at = now() WHERE id = $1`,
		"inativa":             `UPDATE users SET active = FALSE WHERE id = $1`,
	} {
		t.Run(name, func(t *testing.T) {
			w := newWorld(t)
			tokens := w.connect()
			code := w.approve(goodRequest())
			w.exec(sql, w.user)
			w.creds.Forget(w.user)
			if w.works(tokens.AccessToken) {
				t.Error("o acesso ainda vale")
			}
			if _, err := w.refresh(tokens.RefreshToken); codeOf(err) != "invalid_grant" {
				t.Errorf("renovou: %v", err)
			}
			if _, err := w.svc.Token(context.Background(), exchangeOf(code)); codeOf(err) != "invalid_grant" {
				t.Errorf("trocou o código: %v", err)
			}
		})
	}
}

func TestDBRevogar(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	for _, pick := range []func(Tokens) string{
		func(t Tokens) string { return t.AccessToken },
		func(t Tokens) string { return t.RefreshToken },
	} {
		tokens := w.connect()
		if err := w.svc.Revoke(ctx, pick(tokens), "https://outro.com/f"); err != nil || !w.works(tokens.AccessToken) {
			t.Fatalf("outro programa revogou (%v)", err)
		}
		if err := w.svc.Revoke(ctx, pick(tokens), claudeID); err != nil || w.works(tokens.AccessToken) {
			t.Fatalf("revogado, e ainda vale (%v)", err)
		}
		if err := w.svc.Revoke(ctx, pick(tokens), claudeID); err != nil {
			t.Errorf("de novo: %v", err)
		}
	}
}

func TestDBRegistroDinamico(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	c, err := w.svc.Register(ctx, Registration{ClientName: "Cursor", RedirectURIs: []string{"http://127.0.0.1:1/cb"}})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { w.exec(`DELETE FROM oauth_clients WHERE id = $1`, c.ID) })
	req := goodRequest()
	req.ClientID, req.RedirectURI = c.ID, "http://127.0.0.1:51000/cb"
	p, err := w.svc.Describe(ctx, req)
	if err != nil || p.Client.Name != "Cursor" || p.Client.Host != "" || p.Redirect.Kind != RedirectLoopback {
		t.Fatalf("proposta = %+v, %v", p, err)
	}
	exchange := exchangeOf(w.approve(req))
	exchange.ClientID, exchange.RedirectURI = c.ID, req.RedirectURI
	if _, err := w.svc.Token(ctx, exchange); err != nil {
		t.Fatal(err)
	}
	for name, uris := range map[string][]string{"sem volta": nil, "javascript": {"javascript:alert(1)"}, "http de fora": {"https://ok.com/cb", "http://ex.com/cb"}, "demais": make([]string, 21), "grandes": {"https://ex.com/" + strings.Repeat("a", 2000), "https://ex.com/" + strings.Repeat("b", 2000), "https://ex.com/" + strings.Repeat("c", 200)}} {
		if _, err := w.svc.Register(ctx, Registration{RedirectURIs: uris}); codeOf(err) != "invalid_redirect_uri" {
			t.Errorf("%s: %v", name, err)
		}
	}
}

// Falha nossa ao emitir não queima a renovação nem deixa ligação pela metade.
type brokenCredentials struct{ *apicredential.Service }

func (brokenCredentials) Issue(context.Context, apicredential.New) (string, apicredential.Credential, error) {
	return "", apicredential.Credential{}, errors.New("banco fora")
}

func TestDBFalhaAoEmitir(t *testing.T) {
	w := newWorld(t)
	tokens := w.connect()
	code := w.approve(goodRequest())
	w.svc.credentials = brokenCredentials{w.creds}
	if _, err := w.refresh(tokens.RefreshToken); err == nil || codeOf(err) == "invalid_grant" {
		t.Errorf("renovação com o banco fora: %v", err)
	}
	if _, err := w.svc.Token(context.Background(), exchangeOf(code)); err == nil {
		t.Error("troca com o banco fora deu certo")
	}
	w.svc.credentials = w.creds
	if _, err := w.refresh(tokens.RefreshToken); err != nil {
		t.Errorf("a renovação foi queimada: %v", err)
	}
	if list, _ := w.svc.Connections(context.Background(), w.user); len(list) != 1 {
		t.Errorf("ligações = %d; quer 1", len(list))
	}
}

// Desligar e renovar ao mesmo tempo: nenhum dos dois falha por se travarem.
func TestDBDesligarERenovarJuntos(t *testing.T) {
	w := newWorld(t)
	for range 25 {
		tokens := w.connect()
		issued, err := NewRepository(w.db).FindGrantByToken(context.Background(), hashSecret(tokens.RefreshToken))
		if err != nil {
			t.Fatal(err)
		}
		var wg sync.WaitGroup
		wg.Go(func() {
			if _, err := w.refresh(tokens.RefreshToken); err != nil && codeOf(err) != "invalid_grant" {
				t.Errorf("renovar: %v", err)
			}
		})
		wg.Go(func() {
			if err := w.svc.Disconnect(context.Background(), w.user, issued.ID); err != nil {
				t.Errorf("desligar: %v", err)
			}
		})
		wg.Wait()
	}
}

// Dois pedidos juntos com o mesmo código: só um troca, e a ligação cai.
func TestDBMesmoCodigoAoMesmoTempo(t *testing.T) {
	w := newWorld(t)
	code := w.approve(goodRequest())
	var worked atomic.Int32
	var wg sync.WaitGroup
	for range 8 {
		wg.Go(func() {
			if _, err := w.svc.Token(context.Background(), exchangeOf(code)); err == nil {
				worked.Add(1)
			}
		})
	}
	wg.Wait()
	if worked.Load() > 1 {
		t.Errorf("%d trocas com um código", worked.Load())
	}
	if list, _ := w.svc.Connections(context.Background(), w.user); len(list) != 0 {
		t.Errorf("ligações = %d depois do reuso", len(list))
	}
}

// A senha muda entre conferir a renovação e gravar o acesso: ele não nasce.
type raceCredentials struct {
	*apicredential.Service
	before func()
}

func (r raceCredentials) Issue(ctx context.Context, in apicredential.New) (string, apicredential.Credential, error) {
	r.before()
	return r.Service.Issue(ctx, in)
}

func TestDBSenhaTrocadaNoMeioDaRenovacao(t *testing.T) {
	w := newWorld(t)
	tokens := w.connect()
	w.svc.credentials = raceCredentials{w.creds, func() { w.exec(`UPDATE users SET token_version = token_version + 1 WHERE id = $1`, w.user) }}
	if _, err := w.refresh(tokens.RefreshToken); codeOf(err) != "invalid_grant" {
		t.Errorf("renovação = %v", err)
	}
	var alive int
	if err := w.db.QueryRow(context.Background(), `SELECT count(*) FROM api_credentials c JOIN users u ON u.id = c.user_id WHERE u.id = $1 AND c.session_version = u.token_version`, w.user).Scan(&alive); err != nil || alive != 0 {
		t.Errorf("acessos vivos = %d, %v", alive, err)
	}
}

func TestDBFaxina(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	repo := NewRepository(w.db)
	w.connect()
	dead := w.connect()
	issued, err := repo.FindGrantByToken(ctx, hashSecret(dead.RefreshToken))
	if err != nil {
		t.Fatal(err)
	}
	w.exec(`UPDATE oauth_refresh_tokens SET expires_at = now() - interval '1 second' WHERE grant_id = $1`, issued.ID)
	w.exec(`UPDATE oauth_codes SET expires_at = now() - interval '2 days' WHERE user_id = $1`, w.user)
	old, fresh := Client{ID: uuid.NewString(), Name: "velho", RedirectURIs: []string{"https://a.com/b"}}, Client{ID: uuid.NewString(), Name: "novo", RedirectURIs: []string{"https://a.com/b"}}
	for _, c := range []Client{old, fresh} {
		if err := repo.InsertClient(ctx, c); err != nil {
			t.Fatal(err)
		}
	}
	t.Cleanup(func() { w.exec(`DELETE FROM oauth_clients WHERE id = $1`, fresh.ID) })
	w.exec(`UPDATE oauth_clients SET created_at = now() - interval '25 hours' WHERE id = $1`, old.ID)
	cleaned, cancel := context.WithTimeout(ctx, 300*time.Millisecond)
	defer cancel()
	w.svc.RunCleanup(cleaned, time.Hour)

	var codes int
	if err := w.db.QueryRow(ctx, `SELECT count(*) FROM oauth_codes WHERE user_id = $1`, w.user).Scan(&codes); err != nil || codes != 0 {
		t.Errorf("códigos = %d, %v", codes, err)
	}
	if list, _ := w.svc.Connections(ctx, w.user); len(list) != 1 {
		t.Errorf("ligações = %d; quer 1", len(list))
	}
	if _, err := repo.FindClient(ctx, old.ID); !errors.Is(err, ErrUnknownClient) {
		t.Errorf("registro parado ficou: %v", err)
	}
	if _, err := repo.FindClient(ctx, fresh.ID); err != nil {
		t.Errorf("registro novo saiu: %v", err)
	}
}

func TestDBLimiteDeLigacoes(t *testing.T) {
	w := newWorld(t)
	first := w.connect()
	w.exec(`UPDATE oauth_grants SET last_used_at = now() - interval '1 day' WHERE user_id = $1`, w.user)
	w.exec(`INSERT INTO oauth_grants (user_id, client_id, client_name, scopes, resource, session_version)
		SELECT $1, 'x', 'x', '{}', 'x', 0 FROM generate_series(1, $2)`, w.user, MaxGrants-1)
	w.connect()
	if w.creds.Forget(w.user); w.works(first.AccessToken) {
		t.Error("a mais antiga continua")
	}
	if list, _ := w.svc.Connections(context.Background(), w.user); len(list) != MaxGrants {
		t.Errorf("ligações = %d", len(list))
	}
}
