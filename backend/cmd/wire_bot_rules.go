package main

import (
	"context"

	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/botrules"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/ticket"

	"github.com/gin-gonic/gin"
)

// wireBotRules: o motor do bot sem código. Vem antes de wireBotEvents, que liga o
// barramento com quem já se inscreveu.
func (a *app) wireBotRules() {
	store := botrules.NewRepository(a.db)
	a.botRules = botrules.NewEngine(botrules.Deps{
		Store: store, Perms: a.permissionService, Sender: a.richSender, Messages: a.messageService, Roles: a.roleService,
		DMs: a.conversationService, Tickets: ticket.NewService(ticket.NewRepository(a.db), a.permissionService, a.channelService, a.audit), Members: server.ServerRepository(a.db), Users: a.userService, Presence: a.hub,
	})
	a.bus.Subscribe("regras", a.botRules)
	// Bot apagado ou suspenso: as regras param na hora.
	a.apiCredentials.OnRevoked(a.botRules.Revoked)
	a.botRulesService = botrules.NewService(store, a.botRules, func(ctx context.Context, botID string, commands []botcommand.Command) error {
		return a.botCommands.SetRules(ctx, botID, commands)
	})
	handler := botrules.NewHandler(a.botRulesService, a.bots)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) { botrules.Routes(api, handler, a.authMiddleware) })
}

// startBotRules liga as regras aos comandos e botões e começa a rodá-las.
func (a *app) startBotRules() {
	a.botRules.SetResponder(a.interactions)
	a.interactions.SetEngine(a.botRules)
	must(a.botRules.Start(a.ctx), "não foi possível carregar as regras dos bots")
	go a.botRules.Schedule(a.ctx, botrules.ScheduleEvery)
}
