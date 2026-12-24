package mcp

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/platform/bodylimit"
	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Limites do próprio /mcp, por pessoa. Os pedidos que cada ferramenta faz
// contam de novo, nos limites da API.
const (
	perSecond   = 20
	perMinute   = 300
	limiterKeys = 20000
	// maxBatch: a revisão 2025-03-26 aceita vários pedidos num corpo só.
	maxBatch = 10
)

type limits struct{ second, minute *ratelimit.Limiter }

func newLimits() *limits {
	return &limits{second: ratelimit.New(perSecond, time.Second, limiterKeys), minute: ratelimit.New(perMinute, time.Minute, limiterKeys)}
}

func (l *limits) take(key string) (time.Duration, bool) {
	if retry, ok := l.second.Allow(key); !ok {
		return retry, false
	}
	return l.minute.Allow(key)
}

// Routes põe o servidor em /mcp e /api/mcp, no mesmo motor que ele chama por dentro.
func Routes(router *gin.Engine, s *Server) {
	s.engine = router
	limit := bodylimit.Middleware(bodylimit.Config{Default: bodylimit.DefaultLimit, Upload: bodylimit.DefaultLimit})
	for _, path := range []string{"/mcp", "/api/mcp"} {
		router.POST(path, limit, s.handle)
		// Sem fluxo de eventos nem sessão para encerrar.
		router.GET(path, notAllowed)
		router.DELETE(path, notAllowed)
	}
}

func notAllowed(c *gin.Context) {
	c.Header("Allow", http.MethodPost)
	c.JSON(http.StatusMethodNotAllowed, gin.H{"error": "este é o endereço do MCP da Salinha: cole-o na sua IA"})
}

func (s *Server) handle(c *gin.Context) {
	c.Header("Cache-Control", "no-store")
	if !s.allowedOrigin(c.GetHeader("Origin")) {
		c.JSON(http.StatusForbidden, fail(request{}, 0, codeInvalidRequest, "Origin not allowed").body)
		return
	}
	cred, ok := s.authenticate(c)
	if !ok {
		return
	}
	if !s.allow(c, cred, 1) {
		return
	}
	if c.ContentType() != "application/json" {
		c.JSON(http.StatusUnsupportedMediaType, fail(request{}, 0, codeInvalidRequest, "Content-Type must be application/json").body)
		return
	}
	body, err := io.ReadAll(c.Request.Body)
	if err != nil {
		c.JSON(http.StatusRequestEntityTooLarge, fail(request{}, 0, codeInvalidRequest, "o corpo é grande demais").body)
		return
	}
	who := session{cred: cred, token: bearer(c), origin: c.Request}
	if bytes.HasPrefix(bytes.TrimSpace(body), []byte("[")) {
		s.handleBatch(c, body, who)
		return
	}
	var req request
	if json.Unmarshal(body, &req) != nil {
		c.JSON(http.StatusBadRequest, fail(request{}, 0, codeParse, "Parse error").body)
		return
	}
	write(c, s.process(c, req, who))
}

// allow conta n pedidos da pessoa: renovar o acesso ou criar outro token não dá
// um limite novo. false = já respondeu 429.
func (s *Server) allow(c *gin.Context, cred apicredential.Credential, n int) bool {
	for range n {
		if retry, ok := s.limits.take(cred.UserID); !ok {
			c.Header("Retry-After", ratelimit.RetryAfterSeconds(retry))
			c.JSON(http.StatusTooManyRequests, fail(request{}, 0, codeInvalidRequest, "muitos pedidos, espere um pouco").body)
			return false
		}
	}
	return true
}

// bearer lê o token do cabeçalho ("" se não é Bearer nem Bot).
func bearer(c *gin.Context) string {
	scheme, token, _ := strings.Cut(c.GetHeader("Authorization"), " ")
	if !strings.EqualFold(scheme, "Bearer") && !strings.EqualFold(scheme, "Bot") {
		return ""
	}
	return strings.TrimSpace(token)
}

// process confere a forma do pedido, na era dele, e atende. nil = nada a dizer.
func (s *Server) process(c *gin.Context, req request, who session) *reply {
	if req.JSONRPC != "2.0" || (req.Method == "" && !req.notification()) || !validID(req.ID) {
		return fail(request{}, http.StatusBadRequest, codeInvalidRequest, "Invalid Request")
	}
	who.modern = isModern(req, c.GetHeader("MCP-Protocol-Version"))
	if req.notification() {
		return nil
	}
	if who.modern {
		if refusal := checkModern(req, c.Request.Header); refusal != nil {
			return refusal
		}
	}
	if refusal := s.challenge(c, req, who.cred); refusal != nil {
		return refusal
	}
	return s.answer(c.Request.Context(), req, who)
}

// validID: texto ou número (nulo não identifica nada).
func validID(raw json.RawMessage) bool {
	if len(raw) == 0 {
		return true
	}
	return raw[0] == '"' || raw[0] == '-' || (raw[0] >= '0' && raw[0] <= '9')
}

// write responde uma mensagem só: notificação aceita é 202 sem corpo.
func write(c *gin.Context, r *reply) {
	if r == nil {
		c.Status(http.StatusAccepted)
		return
	}
	c.JSON(r.status, r.body)
}

func (s *Server) handleBatch(c *gin.Context, body []byte, who session) {
	var batch []request
	version := c.GetHeader("MCP-Protocol-Version")
	if json.Unmarshal(body, &batch) != nil || len(batch) == 0 || len(batch) > maxBatch || (version != "" && version != assumedVersion) {
		c.JSON(http.StatusBadRequest, fail(request{}, 0, codeInvalidRequest, "Invalid Request").body)
		return
	}
	// Cada item conta; o primeiro já contou na entrada.
	if !s.allow(c, who.cred, len(batch)-1) {
		return
	}
	var out []response
	for _, req := range batch {
		if r := s.process(c, req, who); r != nil {
			out = append(out, r.body)
		}
	}
	if len(out) == 0 {
		c.Status(http.StatusAccepted)
		return
	}
	c.JSON(http.StatusOK, out)
}

// authenticate lê o token. Sem ele, ou com um que não vale, 401 com o caminho
// para pedir autorização (RFC 9728).
func (s *Server) authenticate(c *gin.Context) (apicredential.Credential, bool) {
	token := bearer(c)
	kind, known := apicredential.KindOf(token)
	if !known || kind == authctx.Bot {
		problem := ""
		if token != "" {
			problem = "invalid_token"
		}
		s.unauthorized(c, problem)
		return apicredential.Credential{}, false
	}
	cred, err := s.resolver.Resolve(c.Request.Context(), token)
	switch {
	case errors.Is(err, apicredential.ErrInvalid):
		s.unauthorized(c, "invalid_token")
		return cred, false
	case err != nil:
		// O erro nunca traz o token.
		log.Printf("[mcp] resolver credencial: %v", err)
		c.JSON(http.StatusServiceUnavailable, fail(request{}, 0, codeInvalidRequest, "tente de novo").body)
		return cred, false
	}
	return cred, true
}

func (s *Server) unauthorized(c *gin.Context, problem string) {
	ids := make([]string, len(apicredential.Scopes))
	for i, scope := range apicredential.Scopes {
		ids[i] = scope.ID
	}
	c.Header("WWW-Authenticate", s.challengeHeader(c, problem, ids))
	c.JSON(http.StatusUnauthorized, fail(request{}, 0, codeInvalidRequest, "ligue a conta da Salinha para continuar").body)
}

// challengeHeader aponta os metadados do endereço que foi chamado: o programa
// confere se o resource deles é o que ele usou.
func (s *Server) challengeHeader(c *gin.Context, problem string, scopes []string) string {
	parts := []string{}
	if problem != "" {
		parts = append(parts, `error="`+problem+`"`)
	}
	parts = append(parts, `scope="`+strings.Join(scopes, " ")+`"`, `resource_metadata="`+s.metadataURL+c.FullPath()+`"`)
	return "Bearer " + strings.Join(parts, ", ")
}

// challenge: o programa ligado por OAuth que chama uma ferramenta sem permissão
// recebe 403 com o que pedir, tudo de uma vez, e pode pedir de novo à pessoa. O
// token pessoal não tem como subir de permissão: nele o erro vai para a IA.
func (s *Server) challenge(c *gin.Context, req request, cred apicredential.Credential) *reply {
	if req.Method != "tools/call" || cred.Kind != authctx.OAuth {
		return nil
	}
	lacking := s.table().lacking(req.Params.Name, cred)
	if len(lacking) == 0 {
		return nil
	}
	c.Header("WWW-Authenticate", s.challengeHeader(c, "insufficient_scope", ordered(slices.Concat(cred.Scopes, lacking))))
	return fail(req, http.StatusForbidden, codeInvalidRequest, "Falta permissão: "+strings.Join(lacking, ", "))
}

// allowedOrigin: sem Origin (programa instalado ou servidor), a página do app,
// qualquer página https ou uma do próprio computador. Uma página http de fora é
// o caso do DNS rebinding, que a especificação manda recusar.
func (s *Server) allowedOrigin(origin string) bool {
	if origin == "" || slices.Contains(s.origins, origin) {
		return true
	}
	u, err := url.Parse(origin)
	if err != nil || u.Host == "" {
		return false
	}
	host := u.Hostname()
	return u.Scheme == "https" || u.Scheme == "vscode-webview" || host == "localhost" || host == "127.0.0.1" || host == "::1"
}
