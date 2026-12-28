package main

import (
	"context"

	"gin-quickstart/backend/internal/oficial"
	"gin-quickstart/backend/internal/server"

	"github.com/gin-gonic/gin"
)

// wireOficial: o servidor oficial (ADR 0144). Toda conta nova nasce dentro dele
// (wireAccount chama o Enroll); quem saiu volta pelo rank de servidores.
func (a *app) wireOficial() {
	a.oficial = oficial.NewService(oficial.NewRepository(a.db), a.serverService, a.moderationService)
	a.serverService.OnMemberJoined(func(ctx context.Context, serverID string, member server.ServerMember) {
		a.oficial.Arrived(ctx, serverID, member.UserID)
	})
	handler := oficial.NewHandler(a.oficial)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		oficial.Routes(api, handler, a.authMiddleware)
	})
}
