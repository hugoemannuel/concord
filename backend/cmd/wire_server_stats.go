package main

import (
	"gin-quickstart/backend/internal/serverstats"

	"github.com/gin-gonic/gin"
)

// wireServerStats: estatísticas do servidor (docs/adr/0120). O tempo em voz vem
// das mesmas fotos sem AFK do nível do servidor; o desligamento espera a
// gravação do último minuto, como nele. Os dias fecham em segundo plano.
func (a *app) wireServerStats() {
	repository := serverstats.NewRepository(a.db)
	voice := serverstats.NewVoiceCounter(a.callAFK, repository)
	a.badgeDone = runUntilShutdown(a.badgeDone, func() { voice.Run(a.ctx) })
	go serverstats.NewCloser(repository).Run(a.ctx)

	handler := serverstats.NewHandler(serverstats.NewService(serverstats.NewReportRepository(a.db), a.permissionService))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		serverstats.Routes(api, handler, a.authMiddleware)
	})
}
