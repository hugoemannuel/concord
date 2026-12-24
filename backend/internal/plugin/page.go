package plugin

import (
	_ "embed"
	"regexp"
	"slices"
	"strings"
)

// sdk é a cópia de site/dev/salinha-plugin.js (page_test.go confere que são iguais).
//
//go:embed sdk/salinha-plugin.js
var sdk string

// frameAncestors: quem pode mostrar a página. 'self' é o app web, que sai do
// mesmo endereço; file: é o desktop; localhost, o desenvolvimento.
const frameAncestors = "frame-ancestors 'self' file: http://localhost:*"

// offlineCSP: sem a permissão internet a página não fala com ninguém. O sandbox
// dá uma origem opaca à página mesmo aberta fora do iframe do app: sem ele, ela
// rodaria na origem da Salinha. Nunca acrescente allow-same-origin.
const offlineCSP = "sandbox allow-scripts allow-forms; default-src 'none'; script-src 'unsafe-inline'; " +
	"style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; " +
	"connect-src 'none'; form-action 'none'; base-uri 'none'; " + frameAncestors

const internetCSP = "sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox; " +
	"default-src https: data: blob:; script-src https: 'unsafe-inline'; style-src https: 'unsafe-inline'; " +
	"connect-src https: wss:; form-action https:; base-uri 'none'; " + frameAncestors

// noticeCSP é a do aviso no lugar da página: nem script.
const noticeCSP = "sandbox allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation; " +
	"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; " + frameAncestors

// PageCSP é a política da página hospedada conforme as permissões da versão.
func PageCSP(permissions []string) string {
	if slices.Contains(permissions, PermInternet) {
		return internetCSP
	}
	return offlineCSP
}

// Onde o SDK entra: antes de qualquer script do autor, sem tirar o doctype do
// começo (a página cairia no modo antigo do navegador).
var sdkSpots = []*regexp.Regexp{
	regexp.MustCompile(`(?i)<head(\s[^>]*)?>`),
	regexp.MustCompile(`(?i)<html(\s[^>]*)?>`),
	regexp.MustCompile(`(?i)^\s*<!doctype[^>]*>`),
}

// RenderPage devolve a página do autor com o SDK embutido.
func RenderPage(html string) string {
	script := "<script>" + sdk + "</script>"
	for _, spot := range sdkSpots {
		if at := spot.FindStringIndex(html); at != nil {
			return html[:at[1]] + script + html[at[1]:]
		}
	}
	return "<!doctype html>" + script + html
}

// noticePage é a página de recado (aberta fora do app, fora do ar).
func noticePage(title, text string) string {
	return strings.NewReplacer("{titulo}", title, "{texto}", text).Replace(`<!doctype html>
<html lang="pt-BR"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>{titulo}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#1a1a1e;color:#efeff1;font:16px/1.5 system-ui,sans-serif}
main{max-width:22rem;padding:1.5rem;text-align:center}h1{font-size:1.25rem;margin:0 0 .5rem}p{margin:0;color:#abacb2}</style></head>
<body><main><h1>{titulo}</h1><p>{texto}</p></main></body></html>`)
}
