package main

import (
	"os"
	"strings"

	"gin-quickstart/backend/internal/apoio"

	"github.com/gin-gonic/gin"
)

// wireApoio: campanha de apoio por Pix (internal/apoio, ADR 0078). Fica
// aberta até APOIO_ATE (data com fuso) com ABACATEPAY_API_KEY definida; o
// webhook só vale com ABACATEPAY_WEBHOOK_SECRET (apoio_providers.go). No fechamento, o
// top 10 ganha a badge Coração da Salinha (badges) e o Salinha Bot avisa.
// Depois de fechada, GET /api/apoio segue mostrando o top 10 final mesmo sem
// as variáveis.
func (a *app) wireApoio(badges apoio.BadgeSetter) {
	repo := apoio.NewRepository(a.db)
	provider := pickApoioProvider(os.Getenv("ABACATEPAY_API_KEY"))
	service := apoio.NewService(repo, a.hub, provider, envTime("APOIO_ATE", os.Getenv("APOIO_ATE")), envList("TECH_TEAM_USER_IDS")).
		WithNotifier(salinhaBotNotifier{conversations: a.conversationService, messages: a.messageService}).
		WithBadge(badges)
	a.rankListeners.Add(service.RefreshTop)
	go service.Run(a.ctx)
	handler := apoio.NewHandler(service, strings.TrimSpace(os.Getenv("ABACATEPAY_WEBHOOK_SECRET")))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		apoio.Routes(api, handler, a.authMiddleware)
	})
}
