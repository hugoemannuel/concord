package main

import (
	"gin-quickstart/backend/internal/liveobs"
	"gin-quickstart/backend/internal/usageobs"

	"github.com/gin-gonic/gin"
)

// wireUsage: uso do app (docs/adr/0137). Antes do wireRealtime, que passa os
// eventos de call por a.usage. O desligamento espera o último minuto ser gravado;
// os dias fecham (e as linhas com pessoa vencem) em segundo plano.
func (a *app) wireUsage() {
	repository := usageobs.NewRepository(a.db)
	a.usage = usageobs.NewRecorder(repository)
	a.middlewares = append(a.middlewares, a.usage.Middleware())
	a.badgeDone = runUntilShutdown(a.badgeDone, func() { a.usage.Run(a.ctx) })
	go usageobs.NewCloser(usageobs.NewCloseRepository(a.db)).Run(a.ctx)

	ingest := usageobs.NewHandler(repository)
	// Painel dos devs (dev_badge_users, como o /api/obs/lives).
	report := usageobs.NewReportHandler(liveobs.NewReportRepository(a.db), usageobs.NewReportRepository(a.db))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		usageobs.Routes(api, ingest, report, a.authMiddleware)
	})
}
