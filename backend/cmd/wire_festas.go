package main

import (
	"gin-quickstart/backend/internal/festa"

	"github.com/gin-gonic/gin"
)

// wireFestas: o dia de Natal e a virada do ano em tela cheia, uma vez por
// conta (internal/festa, ADR 0123).
func (a *app) wireFestas() {
	handler := festa.NewHandler(festa.NewService(festa.NewRepository(a.db)))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		festa.Routes(api, handler, a.memberOrGuest)
	})
}
