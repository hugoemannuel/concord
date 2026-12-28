package main

import (
	"gin-quickstart/backend/internal/serverprofile"
	"gin-quickstart/backend/internal/serverranking"

	"github.com/gin-gonic/gin"
)

// wireServerRanking: rank global de servidores (#756) e a opção de ocultar nome
// e ícone. Só lê o nível do servidor (server_levels); não mexe no serverlevel.
func (a *app) wireServerRanking() {
	repository := serverranking.NewRepository(a.db)
	ranking := serverranking.NewService(repository, serverprofile.NewRepository(a.db))
	a.serverRanking = ranking
	handler := serverranking.NewHandler(
		ranking,
		serverranking.NewVisibility(repository, a.audit),
		a.permissionService,
	)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		serverranking.Routes(api, handler, a.authMiddleware)
	})
	a.wireJoinRequests(ranking)
}
