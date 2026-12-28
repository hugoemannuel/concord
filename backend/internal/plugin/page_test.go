package plugin

import (
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

func open(r *gin.Engine, path, dest string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, path, nil)
	if dest != "" {
		req.Header.Set("Sec-Fetch-Dest", dest)
	}
	r.ServeHTTP(w, req)
	return w
}

// directives separa a CSP em nome → valores.
func directives(t *testing.T, w *httptest.ResponseRecorder) map[string]string {
	t.Helper()
	out := map[string]string{}
	for _, d := range strings.Split(w.Header().Get("Content-Security-Policy"), ";") {
		name, value, _ := strings.Cut(strings.TrimSpace(d), " ")
		if _, repeated := out[name]; repeated {
			t.Fatalf("diretiva %q repetida: só a primeira vale", name)
		}
		out[name] = value
	}
	return out
}

const content = "/plugin-pages/" + plgID + "/conteudo"

func commonHeaders(t *testing.T, w *httptest.ResponseRecorder) map[string]string {
	t.Helper()
	csp := directives(t, w)
	if csp["frame-ancestors"] != "'self' file: http://localhost:*" || csp["base-uri"] != "'none'" {
		t.Fatalf("csp: %v", csp)
	}
	for h, want := range map[string]string{"X-Content-Type-Options": "nosniff", "Cache-Control": "no-store", "X-Frame-Options": "", "Referrer-Policy": "no-referrer"} {
		if got := w.Header().Get(h); got != want {
			t.Errorf("%s = %q, quer %q", h, got, want)
		}
	}
	return csp
}

// A página de qualquer pessoa nunca roda com a origem do app: em todo caminho em
// que ela (ou um aviso no lugar dela) sai, a resposta tem sandbox sem allow-same-origin.
func TestPageNeverRunsOnAppOrigin(t *testing.T) {
	st := &fakeStore{page: Page{HTML: "<p>oi</p>"}}
	withNet := &fakeStore{page: Page{HTML: "<p>oi</p>", Permissions: []string{PermInternet}}}
	gone := &fakeStore{pageErr: ErrNotFound}
	casos := []struct {
		nome   string
		w      *httptest.ResponseRecorder
		status int
	}{
		{"na moldura", open(newRouter(st, nil), content, "iframe"), 200},
		{"sem Sec-Fetch-Dest", open(newRouter(st, nil), content, ""), 200},
		{"com internet", open(newRouter(withNet, nil), content, "iframe"), 200},
		{"aberta numa aba", open(newRouter(st, nil), content, "document"), 403},
		{"fora do ar", open(newRouter(gone, nil), content, "iframe"), 404},
		{"id inválido", open(newRouter(st, nil), "/plugin-pages/x/conteudo", "iframe"), 404},
		{"prévia vencida", open(newRouter(st, nil), "/plugin-pages/preview/conteudo?token=x", "iframe"), 404},
		{"prévia numa aba", open(newRouter(st, nil), "/plugin-pages/preview/conteudo?token=x", "document"), 403},
		{"moldura numa aba", open(newRouter(st, nil), "/plugin-pages/"+plgID, "document"), 403},
		{"moldura de id inválido", open(newRouter(st, nil), "/plugin-pages/x", "iframe"), 404},
		{"moldura de prévia sem código", open(newRouter(st, nil), `/plugin-pages/preview?token="><script>`, "iframe"), 404},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			if c.w.Code != c.status {
				t.Fatalf("status %d", c.w.Code)
			}
			sandbox, ok := commonHeaders(t, c.w)["sandbox"]
			if !ok || strings.Contains(sandbox, "allow-same-origin") {
				t.Fatalf("sandbox = %q (existe: %v)", sandbox, ok)
			}
			if strings.Contains(sandbox, "allow-scripts") && strings.Contains(sandbox, "allow-top-navigation") {
				t.Fatalf("página com script não pode levar a janela do app: %q", sandbox)
			}
		})
	}
}

// A moldura é nossa: nada do autor nela, só o nosso script roda, e o iframe de
// dentro não consegue abrir endereço de fora.
func TestShellHoldsThePageInside(t *testing.T) {
	r := newRouter(&fakeStore{page: Page{HTML: "<p>do autor</p>"}}, nil)
	token := strings.Repeat("a", 43)
	for path, src := range map[string]string{
		"/plugin-pages/" + plgID + "?v=3":      "/api/plugin-pages/" + plgID + "/conteudo",
		"/plugin-pages/preview?token=" + token: "/api/plugin-pages/preview/conteudo?token=" + token,
	} {
		w := open(r, path, "iframe")
		csp := commonHeaders(t, w)
		quer := map[string]string{
			"default-src": "'none'", "frame-src": "'self'", "form-action": "'none'",
			"script-src": "'sha256-" + scriptHash(shellScript) + "'",
		}
		for d, want := range quer {
			if csp[d] != want {
				t.Errorf("%s: %s = %q, quer %q", path, d, csp[d], want)
			}
		}
		body := w.Body.String()
		if w.Code != 200 || strings.Contains(body, "do autor") || !strings.Contains(body, `src="`+src+`"`) {
			t.Errorf("%s: %d %s", path, w.Code, body)
		}
		if !strings.Contains(body, `sandbox="allow-scripts allow-forms `) || strings.Contains(body, "allow-same-origin") {
			t.Errorf("%s: iframe de dentro sem sandbox: %s", path, body)
		}
	}
	if strings.Contains(shellScript, "\r") {
		t.Fatal("com CRLF o hash da CSP não bate no navegador")
	}
	if strings.Contains(shellScript, "</script") {
		t.Error("o script da moldura fecharia a própria tag")
	}
}

// Um plugin sem internet não troca a página dele por outra de plugin, que poderia ter.
func TestPageOnlyOpensInsideTheShell(t *testing.T) {
	r := newRouter(&fakeStore{page: Page{HTML: "<p>oi</p>"}}, nil)
	for site, status := range map[string]int{"same-origin": 200, "": 200, "cross-site": 403, "same-site": 403, "none": 403} {
		w := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, content, nil)
		req.Header.Set("Sec-Fetch-Dest", "iframe")
		if site != "" {
			req.Header.Set("Sec-Fetch-Site", site)
		}
		r.ServeHTTP(w, req)
		if w.Code != status {
			t.Errorf("Sec-Fetch-Site %q: %d, quer %d", site, w.Code, status)
		}
	}
}

// Sem a permissão internet, a página não fala com ninguém nem abre janelas.
func TestPageOfflineByDefault(t *testing.T) {
	csp := directives(t, open(newRouter(&fakeStore{page: Page{HTML: "x", Permissions: []string{PermReadMessages}}}, nil), content, "iframe"))
	quer := map[string]string{
		"default-src": "'none'", "connect-src": "'none'", "form-action": "'none'", "img-src": "data: blob:",
		"script-src": "'unsafe-inline'", "sandbox": "allow-scripts allow-forms",
	}
	for d, want := range quer {
		if csp[d] != want {
			t.Errorf("%s = %q, quer %q", d, csp[d], want)
		}
	}
	csp = directives(t, open(newRouter(&fakeStore{page: Page{HTML: "x", Permissions: []string{PermInternet}}}, nil), content, "iframe"))
	if csp["connect-src"] != "https: wss:" || !strings.Contains(csp["sandbox"], "allow-popups") {
		t.Errorf("com internet: %v", csp)
	}
}

func TestAuthorPageIsNotServedInTab(t *testing.T) {
	w := open(newRouter(&fakeStore{page: Page{HTML: "<h1>Entre com sua senha</h1>"}}, nil), content, "document")
	if strings.Contains(w.Body.String(), "Entre com sua senha") || strings.Contains(w.Body.String(), "<script") {
		t.Fatal("a página do autor saiu numa aba com o endereço da Salinha")
	}
}

func TestRenderPageKeepsDoctypeFirst(t *testing.T) {
	casos := map[string]struct{ html, before string }{
		"página inteira":        {"<!DOCTYPE html><html lang=pt><head class=a><title>t</title></head><body>x</body></html>", "<!DOCTYPE html><html lang=pt><head class=a>"},
		"sem head":              {"<!doctype html><html><body>x</body></html>", "<!doctype html><html>"},
		"só doctype":            {"\n<!doctype html><p>x</p>", "\n<!doctype html>"},
		"pedaço":                {"<p>x</p>", "<!doctype html>"},
		"<header> não é <head>": {"<!doctype html><header>x</header>", "<!doctype html>"},
	}
	for nome, c := range casos {
		t.Run(nome, func(t *testing.T) {
			got := RenderPage(c.html)
			if !strings.HasPrefix(got, c.before+"<script>") {
				t.Fatalf("começo: %.80q", got)
			}
			if strings.Replace(got, "<script>"+sdk+"</script>", "", 1) != c.html && !strings.HasSuffix(got, c.html) {
				t.Fatal("mexeu na página do autor")
			}
		})
	}
}

// O SDK embutido é o publicado em site/dev, e não fecha a própria <script>.
func TestEmbeddedSDKMatchesSite(t *testing.T) {
	site, err := os.ReadFile("../../../site/dev/salinha-plugin.js")
	if err != nil {
		t.Fatal(err)
	}
	if string(site) != sdk {
		t.Fatal("copie site/dev/salinha-plugin.js para internal/plugin/sdk/")
	}
	// Até num comentário: o navegador fecha a <script> no primeiro "</script" que achar.
	if strings.Contains(strings.ToLower(sdk), "</script") || strings.Contains(sdk, "<!--") {
		t.Fatal("o SDK quebraria a tag <script>")
	}
}

func TestPreviews(t *testing.T) {
	now := time.Now()
	p := NewPreviews()
	p.now = func() time.Time { return now }
	put := func(owner, html string) string {
		t.Helper()
		token, err := p.Put(owner, Page{HTML: html})
		if err != nil || len(token) < 40 {
			t.Fatalf("%q %v", token, err)
		}
		return token
	}
	a1 := put("a", "1")
	b := put("b", "b")
	a2 := put("a", "2")
	if _, err := p.Get(a1); err == nil {
		t.Fatal("a prévia nova deveria tomar o lugar da anterior da pessoa")
	}
	if got, err := p.Get(a2); err != nil || got.HTML != "2" {
		t.Fatalf("%v %v", got, err)
	}
	now = now.Add(previewTTL - time.Second)
	if _, err := p.Get(a2); err != nil {
		t.Fatal("abrir deveria renovar o prazo")
	}
	now = now.Add(2 * time.Second)
	if _, err := p.Get(a2); err != nil {
		t.Fatal("renovada, ainda valia")
	}
	if _, err := p.Get(b); err == nil {
		t.Fatal("prévia vencida abriu")
	}
	for i := range maxPreviews + 5 {
		now = now.Add(time.Millisecond)
		put(strings.Repeat("x", i+1), "h")
	}
	if len(p.pages) != maxPreviews {
		t.Fatalf("guardou %d prévias", len(p.pages))
	}
	if _, err := p.Put("a", Page{HTML: strings.Repeat("a", MaxHTMLBytes+1)}); err == nil {
		t.Fatal("prévia grande demais passou")
	}
	if _, err := p.Put("a", Page{HTML: "a", Permissions: []string{"tudo"}}); err == nil {
		t.Fatal("permissão inventada passou")
	}
}

func TestPreviewRoundTrip(t *testing.T) {
	r := newRouter(&fakeStore{}, nil)
	w := do(r, "POST", "/plugins/preview", `{"html":"<p>rascunho</p>","permissions":[]}`)
	if w.Code != http.StatusCreated {
		t.Fatalf("%d %s", w.Code, w.Body)
	}
	path := strings.Split(strings.Split(w.Body.String(), `"path":"/api`)[1], `"`)[0]
	path = strings.Replace(path, "/preview?", "/preview/conteudo?", 1)
	if got := open(r, path, "iframe"); got.Code != 200 || !strings.Contains(got.Body.String(), "<p>rascunho</p>") {
		t.Fatalf("%d %.100s", got.Code, got.Body)
	}
}
