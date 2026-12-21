package main

import (
	"gin-quickstart/backend/internal/agegate"

	"github.com/gin-gonic/gin"
)

// wireAgeGate: o aviso de idade dos canais 18+ (docs/adr/0111). Vem depois das
// chamadas: desfazer a confirmação tira a pessoa da voz de um canal 18+.
func (a *app) wireAgeGate() {
	svc := agegate.NewService(agegate.NewRepository(a.db), a.permissionService, a.hub, a.callService)
	a.userService.OnBirthdayChanged(svc.BirthdayChanged)
	handler := agegate.NewHandler(svc)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		agegate.Routes(api, handler, a.authMiddleware)
	})
}
