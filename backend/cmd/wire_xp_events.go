package main

import (
	"math/rand/v2"

	"gin-quickstart/backend/internal/admin"
	"gin-quickstart/backend/internal/xpevent"

	"github.com/gin-gonic/gin"
)

// wireXPEvents: eventos de XP multiplicado (docs/adr/0090-eventos-de-xp-sorteados.md).
// Feriado nacional o dia todo; os outros sorteados uns 2 por mês e gravados
// antes. O time tech (TECH_TEAM_USER_IDS) gerencia pelo painel (/admin/eventos-xp)
// ou pela API legada. Devolve o serviço para o XP de voz (level) multiplicar.
func (a *app) wireXPEvents() *xpevent.Service {
	techIDs := envList("TECH_TEAM_USER_IDS")
	service := xpevent.NewService(xpevent.NewRepository(a.db), a.hub, rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64()))).
		WithAudit(admin.NewAuditLog(a.db))
	go service.Run(a.ctx)
	handler := xpevent.NewHandler(service, techIDs)
	adminHandler := xpevent.NewAdminHandler(service)
	requireTeam := admin.RequireTeam(admin.NewTeam(techIDs))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		xpevent.Routes(api, handler, a.authMiddleware)
		xpevent.AdminRoutes(api, adminHandler, a.authMiddleware, requireTeam)
	})
	return service
}
