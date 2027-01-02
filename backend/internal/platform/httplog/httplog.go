// Package httplog é o log de pedidos do gin sem segredos na URL: o token de
// mídia (?token= em /api/media), o do WebSocket (?ticket= e o ?token= legado) e o do LiveKit
// (?access_token= em /rtc) viram REDACTED. O mesmo vale para o texto das buscas do
// painel do time (?q= em /api/admin), que pode ser o e-mail de alguém, e para o token
// que vai no próprio caminho (webhook e resposta a comando).
package httplog

import (
	"fmt"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

var secretParams = []string{"token", "ticket", "access_token"}

// privateParams: parâmetros que são dado pessoal só em algumas rotas (prefixo
// do caminho → parâmetros).
var privateParams = map[string][]string{
	"/api/admin/": {"q"},
	// O pedido de autorização de um programa: o que amarra a resposta a ele.
	"/oauth/": {"state", "code_challenge"},
}

// hiddenParams: o que esconder na query de um caminho.
func hiddenParams(base string) []string {
	for prefix, params := range privateParams {
		if strings.HasPrefix(base, prefix) {
			return append(append([]string{}, params...), secretParams...)
		}
	}
	return secretParams
}

// RedactQuery troca o valor dos parâmetros secretos; query ilegível é
// descartada inteira.
func RedactQuery(path string) string {
	base, rawQuery, found := strings.Cut(path, "?")
	if !found {
		return path
	}
	query, err := url.ParseQuery(rawQuery)
	if err != nil {
		return base
	}
	changed := false
	for _, key := range hiddenParams(base) {
		if query.Has(key) {
			query.Set(key, "REDACTED")
			changed = true
		}
	}
	if !changed {
		return path
	}
	return base + "?" + query.Encode()
}

// privatePeople: rotas em que o log diria quem anotou sobre quem (apelido de
// amigo e nota particular). O id da pessoa não vai para o log.
var privatePeople = regexp.MustCompile(`^/api/users/[^/]+/(friend-nickname|personal-note)$`)

// pathSecrets: rotas em que o segredo é um pedaço do caminho, porque quem chama não
// manda cabeçalho: /api/webhooks/<id>/<token> e /api/interactions/<id>/<token>.
var pathSecrets = regexp.MustCompile(`^(/+api/+(?:webhooks|interactions)/+[^/]+/+)([^/?]+)`)

// managed: o que vem depois do id nas rotas com login, que não é segredo.
var managed = map[string]bool{"token": true, "avatar": true}

func redactSecret(path string) string {
	m := pathSecrets.FindStringSubmatch(path)
	if m == nil || managed[m[2]] {
		return path
	}
	return m[1] + "REDACTED" + path[len(m[0]):]
}

// RedactPath esconde da URL o que o log não pode guardar.
func RedactPath(path string) string {
	path = redactSecret(path)
	base, _, _ := strings.Cut(path, "?")
	if m := privatePeople.FindStringSubmatch(base); m != nil {
		return "/api/users/REDACTED/" + m[1]
	}
	return RedactQuery(path)
}

// SkipTelemetry tira do log a telemetria do app que deu certo (POST em /api/obs):
// chega sozinha a cada 20 s de cada pessoa em live e era uma em cada sete linhas
// do journal. O que falhou continua aparecendo.
func SkipTelemetry(c *gin.Context) bool {
	return c.Request.Method == http.MethodPost && strings.HasPrefix(c.Request.URL.Path, "/api/obs/") &&
		c.Writer.Status() < http.StatusBadRequest
}

// Formatter é o formato padrão do gin (gin.defaultLogFormatter) com a URL
// passada por RedactPath.
func Formatter(param gin.LogFormatterParams) string {
	var statusColor, methodColor, resetColor string
	if param.IsOutputColor() {
		statusColor = param.StatusCodeColor()
		methodColor = param.MethodColor()
		resetColor = param.ResetColor()
	}
	if param.Latency > time.Minute {
		param.Latency = param.Latency.Truncate(time.Second)
	}
	return fmt.Sprintf("[GIN] %v |%s %3d %s| %13v | %15s |%s %-7s %s %#v\n%s",
		param.TimeStamp.Format("2006/01/02 - 15:04:05"),
		statusColor, param.StatusCode, resetColor,
		param.Latency,
		param.ClientIP,
		methodColor, param.Method, resetColor,
		RedactPath(param.Path),
		param.ErrorMessage,
	)
}
