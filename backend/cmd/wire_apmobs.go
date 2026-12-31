package main

import (
	"strings"

	"gin-quickstart/backend/internal/admin"
	"gin-quickstart/backend/internal/apmobs"
	"gin-quickstart/backend/internal/platform/apptrace"

	"github.com/gin-gonic/gin"
)

// wireApmObs liga a observabilidade de queries SQL e renderização React para a
// aba Desempenho em /admin/desempenho (docs/adr/0143-observabilidade-de-queries-e-render.md).
func (a *app) wireApmObs() {
	recorder := apptrace.NewRecorder(apptrace.Config{Skip: skipApmTrace})
	a.middlewares = append(a.middlewares, recorder.Middleware())

	repo := apmobs.NewRepository(a.db)
	collector := apmobs.NewCollector(recorder, repo)
	go collector.Run(a.ctx)
	a.onExit("desempenho", collector.Flush)
	go apmobs.NewRetention(repo).Run(a.ctx)

	team := admin.NewTeam(envList("TECH_TEAM_USER_IDS"))
	ingest := apmobs.NewIngestHandler(repo)
	report := apmobs.NewReportHandler(apmobs.NewReports(repo))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		apmobs.IngestRoutes(api, ingest, a.authMiddleware)
		apmobs.AdminRoutes(api, report, a.authMiddleware, admin.RequireTeam(team))
	})
}

// skipApmTrace: fora da medição ficam o que o skipMetrics já tira, o /ws (só
// "responde" quando a conexão fecha: seria um pedido de horas), a chegada das
// medições de tela e a própria aba.
func skipApmTrace(c *gin.Context) bool {
	if skipMetrics(c) {
		return true
	}
	route := c.FullPath()
	return route == "/ws" || route == "/api/obs/render" || strings.HasPrefix(route, "/api/admin/desempenho")
}
