package apmobs

import "github.com/gin-gonic/gin"

// IngestRoutes registra o envio de métricas de render do app (só conta autenticada).
func IngestRoutes(api *gin.RouterGroup, h *IngestHandler, authMiddleware gin.HandlerFunc) {
	api.POST("/obs/render", authMiddleware, h.Ingest)
}

// AdminRoutes registra a aba Desempenho no painel do time (404 para quem não é do time).
func AdminRoutes(api *gin.RouterGroup, h *ReportHandler, authMiddleware, teamMiddleware gin.HandlerFunc) {
	g := api.Group("/admin/desempenho", authMiddleware, teamMiddleware)
	g.GET("/resumo", h.Summary)
	g.GET("/atencao", h.Attention)
	g.GET("/endpoints", h.Endpoints)
	g.GET("/endpoints/detalhe", h.EndpointDetail)
	g.GET("/consultas", h.Queries)
	g.GET("/consultas/detalhe", h.QueryDetail)
	g.GET("/render", h.Render)
	g.GET("/render/detalhe", h.RenderDetail)
}
