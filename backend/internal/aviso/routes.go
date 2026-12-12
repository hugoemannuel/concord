package aviso

import "github.com/gin-gonic/gin"

// Routes: ver os avisos no ar é de quem está logado; enviar, encerrar e o
// histórico, do time tech (o serviço confere). A imagem é pública.
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	router.GET("/avisos/imagens/:id", h.Image)
	g := router.Group("/avisos", authMiddleware)
	g.GET("", h.View)
	g.GET("/historico", h.History)
	g.POST("", h.Send)
	g.DELETE("/:id", h.End)
}
