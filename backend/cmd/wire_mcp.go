package main

import (
	"strings"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/linkpreview"
	"gin-quickstart/backend/internal/mcp"
	"gin-quickstart/backend/internal/oauth"

	"github.com/gin-gonic/gin"
)

// oauthConfig: APP_URL é o app web, com a página /autorizar. MCP_PUBLIC_URL é por
// onde as IAs chegam ao backend; em produção é o mesmo endereço (o Caddy leva
// /mcp, /oauth/* e /.well-known/oauth-* para cá), no dev são portas diferentes.
func oauthConfig() oauth.Config {
	appURL := strings.TrimRight(envOr("APP_URL", "http://localhost:5173"), "/")
	return oauth.Config{AppURL: appURL, Issuer: strings.TrimRight(envOr("MCP_PUBLIC_URL", appURL), "/")}
}

// wireMCP: tokens pessoais, programas ligados à conta e o servidor MCP (ADR 0135).
func (a *app) wireMCP() {
	cfg, internet := oauthConfig(), linkpreview.NewSafeClient()
	service := oauth.NewService(cfg, oauth.NewRepository(a.db), a.apiCredentials, internet)
	go service.RunCleanup(a.ctx, oauth.CleanupInterval)
	handler := oauth.NewHandler(service)
	server := mcp.NewServer(a.apiCredentials, internet, cfg.Issuer, cfg.AppURL)
	a.route(func(router *gin.Engine, api *gin.RouterGroup) {
		oauth.PublicRoutes(router, handler)
		oauth.PersonRoutes(api, handler, a.authMiddleware)
		apicredential.Routes(api, apicredential.NewHandler(a.apiCredentials), a.authMiddleware)
		mcp.Routes(router, server)
	})
}
