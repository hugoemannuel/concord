package main

import (
	"gin-quickstart/backend/internal/typingstyle"

	"github.com/gin-gonic/gin"
)

// wireTypingStyle: o "digitando" personalizado (docs/adr/0118). Vem antes do
// wireCore: o bloqueio de amizade (wireCore) e o evento de digitar
// (wireRealtime) usam a mesma memória.
func (a *app) wireTypingStyle() {
	repository := typingstyle.NewRepository(a.db)
	a.typingLive = typingstyle.NewLive(repository)
	a.typingService = typingstyle.NewService(repository, a.typingLive)
	handler := typingstyle.NewHandler(a.typingService)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		typingstyle.Routes(api, handler, a.authMiddleware)
	})
}
