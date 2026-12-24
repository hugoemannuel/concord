package apiaccess

import (
	"context"
	"errors"
	"log"
	"net/http"
	"strconv"
	"strings"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Resolver diz de quem é o token (apicredential.Service).
type Resolver interface {
	Resolve(ctx context.Context, token string) (apicredential.Credential, error)
}

// Gate é a porta das credenciais de API dentro do middleware de auth.
type Gate struct {
	resolver Resolver
	limits   *limits
}

func NewGate(resolver Resolver) *Gate {
	return &Gate{resolver: resolver, limits: newLimits()}
}

// Admit cuida do pedido que veio com credencial de API. handled false = não é
// de API (segue como sessão do app). Com handled, ok false = já respondeu a recusa.
func (g *Gate) Admit(c *gin.Context) (handled, ok bool) {
	cred, found, err := g.credential(c)
	if !found {
		return false, false
	}
	if err != nil {
		refuseCredential(c, err)
		return true, false
	}
	route, open := Lookup(c.Request.Method, c.FullPath())
	if refusal := decide(cred, route, open); refusal != nil {
		c.AbortWithStatusJSON(http.StatusForbidden, refusal)
		return true, false
	}
	if retry, allowed := g.limits.take(c, cred.ID, route); !allowed {
		seconds := ratelimit.RetryAfterSeconds(retry)
		c.Header("Retry-After", seconds)
		n, _ := strconv.Atoi(seconds)
		c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{"error": "muitos pedidos, espere um pouco", "code": "rate_limited", "retry_after": n})
		return true, false
	}
	c.Set(authctx.UserIDKey, cred.UserID)
	authctx.SetCredential(c, cred.Context())
	return true, true
}

// credential: a do contexto (chamada por dentro) ou a do cabeçalho Authorization.
func (g *Gate) credential(c *gin.Context) (cred apicredential.Credential, found bool, err error) {
	if cred, ok := principalOf(c.Request.Context()); ok {
		return cred, true, nil
	}
	token, ok := headerToken(c.GetHeader("Authorization"))
	if !ok {
		return apicredential.Credential{}, false, nil
	}
	cred, err = g.resolver.Resolve(c.Request.Context(), token)
	return cred, true, err
}

// headerToken lê "Bot <token>" ou "Bearer <token>" quando o token é da API.
func headerToken(header string) (string, bool) {
	scheme, token, found := strings.Cut(header, " ")
	if !found || (!strings.EqualFold(scheme, "Bot") && !strings.EqualFold(scheme, "Bearer")) {
		return "", false
	}
	token = strings.TrimSpace(token)
	_, ok := apicredential.KindOf(token)
	return token, ok
}

func refuseCredential(c *gin.Context, err error) {
	if errors.Is(err, apicredential.ErrInvalid) {
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "token inválido", "code": "token_invalid"})
		return
	}
	// O erro nunca traz o token.
	log.Printf("[apiaccess] resolver credencial: %v", err)
	c.AbortWithStatusJSON(http.StatusServiceUnavailable, gin.H{"error": "tente de novo"})
}

// decide: nil = pode. Nega por padrão.
func decide(cred apicredential.Credential, route Route, open bool) gin.H {
	switch {
	case !open, cred.Kind == authctx.Bot && !route.Bot, cred.Kind != authctx.Bot && route.Scope == "":
		return gin.H{"error": "esta rota não aceita token de API", "code": "route_not_allowed"}
	case cred.Kind != authctx.Bot && !cred.Context().Has(route.Scope):
		return gin.H{"error": "falta o escopo " + route.Scope, "code": "missing_scope", "scope": route.Scope}
	}
	return nil
}
