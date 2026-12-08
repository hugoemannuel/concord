package main

import (
	"math/rand/v2"

	"gin-quickstart/backend/internal/xpevent"

	"github.com/gin-gonic/gin"
)

// wireXPEvents: eventos de XP multiplicado (docs/adr/0090-eventos-de-xp-sorteados.md).
// Feriado nacional o dia todo; os outros sorteados uns 2 por mês e gravados
// antes. O time tech (TECH_TEAM_USER_IDS) dispara e cancela pela API. Devolve
// o serviço para o XP de voz (level) multiplicar.
func (a *app) wireXPEvents() *xpevent.Service {
	service := xpevent.NewService(xpevent.NewRepository(a.db), a.hub, rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64())))
	go service.Run(a.ctx)
	handler := xpevent.NewHandler(service, envList("TECH_TEAM_USER_IDS"))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		xpevent.Routes(api, handler, a.authMiddleware)
	})
	return service
}
