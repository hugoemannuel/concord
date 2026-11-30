package cosmetics

import "github.com/gin-gonic/gin"

// Routes registra as rotas públicas das molduras pré-definidas.
func Routes(router *gin.RouterGroup, handler *DecorationHandler) {
	router.GET("/decorations/:asset", handler.Serve)
	router.GET("/decorations/:asset/static", handler.ServeStatic)
}
