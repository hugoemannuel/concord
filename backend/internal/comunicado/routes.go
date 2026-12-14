package comunicado

import "github.com/gin-gonic/gin"

// Routes: fora de /api (sem sessão: quem chama está na VPS, com o token).
func Routes(router *gin.Engine, h *Handler) {
	router.POST(Path, h.Send)
}
