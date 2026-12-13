package main

import (
	"gin-quickstart/backend/internal/joinrequest"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/serverranking"

	"github.com/gin-gonic/gin"
)

// wireJoinRequests: pedido de entrada em servidor do rank global (#783). Recebe o
// rank de quem o monta (wireServerRanking) para usar o mesmo cache do top.
func (a *app) wireJoinRequests(ranking *serverranking.Service) {
	members := server.ServerRepository(a.db)
	members.SetPermissionCache(a.permissionService)
	svc := joinrequest.NewService(joinrequest.NewRepository(a.db), members, a.serverService, ranking, a.hub)
	handler := joinrequest.NewHandler(svc, a.permissionService)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		joinrequest.Routes(api, handler, a.authMiddleware, a.requireVerified)
	})
}
