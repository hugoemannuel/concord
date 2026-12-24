package main

import (
	"context"
	"os"
	"sync"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/botevent"
	"gin-quickstart/backend/internal/botgateway"
	"gin-quickstart/backend/internal/push"
	"gin-quickstart/backend/internal/server"

	"github.com/gin-gonic/gin"
)

// wireBotEvents: o barramento de eventos dos bots e quem consome dele (o gateway;
// as chamadas HTTP e o motor sem código se inscrevem aqui, antes do Start).
func (a *app) wireBotEvents() {
	a.botGateway = botgateway.New(a.apiCredentials, a.bots, a.hub)
	// Token trocado, bot apagado ou suspenso: as conexões dele caem na hora.
	a.apiCredentials.OnRevoked(a.botGateway.Disconnect)
	a.bus.Subscribe("gateway", a.botGateway)

	must(a.bus.Start(a.ctx, botevent.Deps{
		Installs: botapp.NewRepository(a.db), Perms: a.permissionService, Reader: a.botAccess,
		Mentions:      push.Mentions{Members: push.NewRepository(a.db)},
		Conversations: a.conversationRepository, Members: server.ServerRepository(a.db), Servers: a.serverService,
	}), "não foi possível carregar os bots instalados")

	// Depois de tudo ligado: apagar um bot avisa o gateway e o barramento.
	go a.bots.DeleteOrphans(a.ctx)

	handler := botgateway.NewHandler(a.botGateway, os.Getenv("API_PUBLIC_URL"))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		botgateway.Routes(api, handler, a.authMiddleware, botapp.OnlyBot)
	})
}

// closeSockets fecha os WebSockets dos apps e dos bots com o aviso de reinício.
func (a *app) closeSockets(ctx context.Context) {
	a.stopInteractions()
	var wg sync.WaitGroup
	wg.Go(func() { a.hub.Shutdown(ctx) })
	wg.Go(func() { a.botGateway.Shutdown(ctx) })
	wg.Wait()
}
