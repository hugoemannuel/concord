package liveobs

import "github.com/gin-gonic/gin"

// TelemetryRoutes: o app manda a telemetria (só conta com login; visitante não).
func TelemetryRoutes(router *gin.RouterGroup, handler *TelemetryHandler, authMiddleware gin.HandlerFunc) {
	router.POST("/obs/telemetry", authMiddleware, handler.Ingest)
}

// ReportRoutes: o painel das lives (o handler confere se é dev).
func ReportRoutes(router *gin.RouterGroup, handler *ReportHandler, authMiddleware gin.HandlerFunc) {
	router.GET("/obs/lives", authMiddleware, handler.Lives)
}

// EngineRoutes: motor novo × Chromium (ADR 0136; o handler confere se é dev).
func EngineRoutes(router *gin.RouterGroup, handler *EngineHandler, authMiddleware gin.HandlerFunc) {
	router.GET("/obs/engine", authMiddleware, handler.Engine)
}
