package plugin

import (
	"crypto/sha256"
	_ "embed"
	"encoding/base64"
	"html"
	"strings"
)

//go:embed sdk/moldura.js
var shellFile string

// shellScript repassa a conversa entre o app e a página do plugin. O navegador troca o
// CRLF por LF antes de conferir a CSP: num backend compilado no Windows, sem esta troca o
// hash não bateria e a moldura não rodaria.
var shellScript = strings.ReplaceAll(shellFile, "\r\n", "\n")

// shellCSP é a da moldura: nossa, sem nada do autor. O frame-src dela é a trava
// que a página do autor não tem como furar: o iframe de dentro só abre endereço
// da Salinha, mesmo quando é a própria página que navega. Sem a moldura, ela
// levaria o painel (e a conversa com o app) para um site de fora. A moldura não
// leva sandbox: com origem opaca, o frame-ancestors 'self' da página a recusaria.
var shellCSP = "default-src 'none'; script-src 'sha256-" + scriptHash(shellScript) + "'; style-src 'unsafe-inline'; " +
	"frame-src 'self'; base-uri 'none'; form-action 'none'; " + frameAncestors

func scriptHash(script string) string {
	sum := sha256.Sum256([]byte(script))
	return base64.StdEncoding.EncodeToString(sum[:])
}

// renderShell é a página que o app abre; src é a do autor, isolada por atributo e
// pela CSP dela (que ainda tira as janelas de quem não pediu internet).
func renderShell(src string) string {
	return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Plugin</title>` +
		`<style>html,body{margin:0;height:100%;overflow:hidden}iframe{display:block;border:0;width:100%;height:100%}</style></head>` +
		`<body><iframe title="Plugin" sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox" ` +
		`referrerpolicy="no-referrer" src="` + html.EscapeString(src) + `"></iframe><script>` + shellScript + `</script></body></html>`
}
