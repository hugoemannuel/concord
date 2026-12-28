package main

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/auth"
	"gin-quickstart/backend/internal/platform/mailer"
	"gin-quickstart/backend/internal/platform/websocket"
	"gin-quickstart/backend/internal/updates"
	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
)

// wireRealtime: endpoint do WebSocket, presença e digitação.
func (a *app) wireRealtime() {
	// "Fulano está digitando…": mesma regra de escrita das mensagens.
	typing := websocket.NewTyping(a.hub.Hub, a.roomAccess, a.userService.FindByID).WithStyles(a.typingLive)
	connAuth := websocket.NewConnectAuth(a.authService)
	wsHandler := websocket.WsHandler(a.hub.Hub, connAuth, a.permissionService, a.permissionService, a.conversationService, a.usage.CallRouter(a.callPresence.Router(a.callAFK.Router(a.groupCalls.Router(a.callService)))), typing).WithMobileApps(a.mobileApps)
	a.hub.SetDisconnectHandler(a.callService.HandleDisconnect)

	a.route(func(router *gin.Engine, api *gin.RouterGroup) {
		presence := api.Group("/presence")
		presence.Use(a.authMiddleware)
		{
			presence.GET("", wsHandler.Presence)
			presence.GET("/", wsHandler.Presence)
			presence.GET("/activities", wsHandler.Activities)
			// Com ids demais para a URL (servidor grande), a lista vai no corpo.
			presence.POST("", wsHandler.Presence)
			presence.POST("/activities", wsHandler.Activities)
		}
		// Ticket de uso único para abrir o WebSocket (docs/adr/0046): o Bearer
		// (conta ou visitante) é conferido no próprio handler.
		api.POST("/ws/ticket", connAuth.IssueTicket)
		// WebSocket: ?ticket= (ou ?token= dos apps antigos).
		router.GET("/ws", wsHandler.ServeWS)
	})
}

// wireAccount: login, cadastro, e-mails da conta e troca de @/e-mail.
func (a *app) wireAccount() {
	appURL := envOr("APP_URL", "http://localhost:5173")
	a.emailService = auth.NewEmailService(a.authRepository, a.userService, a.authService, mailer.FromEnv(), appURL)
	go auth.NewEmailReminderJob(a.authRepository, a.emailService).Run(a.ctx)
	authHandler := auth.AuthHandler(a.authService, a.userService).WithEmail(a.emailService).WithPunishments(a.activePunishment)
	authHandler.OnRegistered(a.oficial.Enroll)
	// Trocar @, e-mail e senha em Minha conta: o @ novo vai para todos pelo hub.
	a.accountService = user.NewAccountService(a.userRepository, a.hub)
	accountHandler := auth.NewAccountHandler(authHandler, a.userService, a.accountService).
		WithPasswords(auth.NewPasswords(a.userService, a.authService))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		auth.AuthRoutes(api, authHandler, a.authMiddleware)
		auth.AccountRoutes(api, accountHandler, a.authMiddleware)
	})
	a.wireAccountDeletion(accountHandler)
	a.wireMessagePurge(accountHandler)
}

// wireUpdates: atualizações do app (scripts/release-win.sh publica em UPDATES_DIR).
func (a *app) wireUpdates() {
	updatesDir := envOr("UPDATES_DIR", "updates")
	// Versão nova publicada: avisa os apps na hora (sem esperar a checagem periódica).
	go updates.NewWatcher(updatesDir, func(r updates.Release) {
		log.Printf("[updates] nova versão em %s: %s", r.File, r.Version)
		a.hub.PublishAppUpdate(r.File, r.Version)
	}).Run(context.Background(), updates.PollInterval)
	a.route(func(router *gin.Engine, _ *gin.RouterGroup) {
		updates.Routes(router, updatesDir)
	})
}
