package main

import (
	"gin-quickstart/backend/internal/expression"
	"gin-quickstart/backend/internal/stickerpack"

	"github.com/gin-gonic/gin"
)

// wireExpressions: a regra de usar emojis e figurinhas de outros servidores e dos
// pacotes do app (packs) e a origem deles para quem recebe (ADRs 0054 e 0124).
func (a *app) wireExpressions(packs *stickerpack.Packs) {
	repository := expression.NewRepository(a.db)
	a.messageService.SetExpressionGuard(expression.NewGuard(repository, a.permissionService, packs))
	handler := expression.NewHandler(expression.NewResolver(repository))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		expression.Routes(api, handler, a.authMiddleware)
	})
}
