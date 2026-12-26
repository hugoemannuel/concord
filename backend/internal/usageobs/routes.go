package usageobs

import "github.com/gin-gonic/gin"

// Routes: o app manda a contagem (POST) e os devs leem os totais (GET; o
// handler confere se é dev).
func Routes(router *gin.RouterGroup, ingest *Handler, report *ReportHandler, authMiddleware gin.HandlerFunc) {
	router.POST("/obs/usage", authMiddleware, ingest.Ingest)
	router.GET("/obs/usage", authMiddleware, report.Usage)
}
