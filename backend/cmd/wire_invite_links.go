package main

import (
	"gin-quickstart/backend/internal/invitelink"
	"gin-quickstart/backend/internal/server"

	"github.com/gin-gonic/gin"
)

// wireInviteLinks: o link próprio do servidor e os convites com validade (ADR
// 0114). O serverService passa a resolver qualquer código por aqui também.
func (a *app) wireInviteLinks() {
	repo := invitelink.NewRepository(a.db)
	service := invitelink.NewService(repo, a.serverService, a.audit, server.NewTimedInviteCode)
	a.inviteLinkService = service
	a.serverService.SetInviteLinks(repo)
	go service.Run(a.ctx)
	handler := invitelink.NewHandler(service, a.permissionService)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		invitelink.Routes(api, handler, a.authMiddleware)
	})
}
