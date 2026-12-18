package main

import (
	"time"

	"gin-quickstart/backend/internal/salinhasemjogo"
	"gin-quickstart/backend/internal/server"

	"github.com/gin-gonic/gin"
)

// salinhasSweepEvery: de quanto em quanto tempo as partidas vencidas são encerradas.
const salinhasSweepEvery = time.Minute

// wireSalinhasEmJogo: vagas e duelos entre servidores (#829). Vem depois dos
// visitantes: quem pega lugar entra como visitante na call (ADR 0106).
func (a *app) wireSalinhasEmJogo() {
	members := server.ServerRepository(a.db)
	members.SetPermissionCache(a.permissionService)
	svc := salinhasemjogo.NewService(salinhasemjogo.NewRepository(a.db), salinhasemjogo.Deps{
		Members:  members,
		Perms:    a.permissionService,
		Channels: a.channelService,
		Access:   a.guestService,
		Notify:   salinhaBotNotifier{conversations: a.conversationService, messages: a.messageService},
		Pub:      a.hub,
	})
	go svc.RunSweeper(a.ctx, salinhasSweepEvery)
	handler := salinhasemjogo.NewHandler(svc)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		salinhasemjogo.Routes(api, handler, a.authMiddleware, a.requireVerified)
	})
}
