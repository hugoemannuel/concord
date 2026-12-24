package oauth

import (
	"time"

	"gin-quickstart/backend/internal/platform/bodylimit"
	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

const (
	maxBody     = 64 << 10
	limiterKeys = 20000
	slowDown    = "muitos pedidos, espere um pouco"
)

// PublicRoutes: o que os programas chamam, na raiz do endereço (fora do /api).
func PublicRoutes(router gin.IRouter, h *Handler) {
	metadata := router.Group("/.well-known")
	metadata.GET("/oauth-authorization-server", h.AuthorizationServer)
	metadata.GET("/oauth-protected-resource", h.ProtectedResource(resourcePaths[0]))
	for _, path := range resourcePaths {
		metadata.GET("/oauth-protected-resource"+path, h.ProtectedResource(path))
	}

	limit := func(n int, window time.Duration) gin.HandlerFunc {
		return ratelimit.ByIP(ratelimit.New(n, window, limiterKeys), slowDown)
	}
	programs := router.Group("/oauth", bodylimit.Middleware(bodylimit.Config{Default: maxBody, Upload: maxBody}))
	programs.GET("/authorize", limit(60, time.Minute), h.Authorize)
	programs.POST("/token", limit(60, time.Minute), h.Token)
	programs.POST("/revoke", limit(60, time.Minute), h.Revoke)
	programs.POST("/register", limit(60, time.Hour), h.Register)
}

// PersonRoutes: a tela de autorizar e as ligações. Só a sessão do app: nenhuma
// destas rotas está na tabela da API, então um token não autoriza outro.
func PersonRoutes(api *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	person := api.Group("/oauth", authMiddleware)
	// Mostrar pode buscar a ficha do programa na internet: conta por pessoa.
	perPerson := ratelimit.ByUser(ratelimit.New(30, time.Minute, limiterKeys), slowDown)
	person.POST("/authorization", perPerson, h.Describe)
	person.POST("/authorization/decision", perPerson, h.Decide)
	person.GET("/connections", h.Connections)
	person.DELETE("/connections/:id", h.Disconnect)
}
