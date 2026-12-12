package main

import (
	"gin-quickstart/backend/internal/gamesuggestion"

	"github.com/gin-gonic/gin"
)

// wireGameSuggestions: jogos sugeridos para os servidores de jogos da Salinha.
// Qualquer conta sugere; a lista é do time tech (TECH_TEAM_USER_IDS).
func (a *app) wireGameSuggestions() {
	service := gamesuggestion.NewService(gamesuggestion.NewRepository(a.db), envList("TECH_TEAM_USER_IDS"))
	handler := gamesuggestion.NewHandler(service)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		gamesuggestion.Routes(api, handler, a.authMiddleware)
	})
}
