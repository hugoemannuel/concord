package main

import (
	"gin-quickstart/backend/internal/rankprivacy"

	"github.com/gin-gonic/gin"
)

// wireRankPrivacy: a opção "aparecer nos ranks" de cada pessoa. Desligada, os
// ranks que listam pessoas mostram a linha como Pessoa oculta; trocar avisa os
// ranks registrados em a.rankListeners (cache do nível, top ao vivo do apoio).
func (a *app) wireRankPrivacy() {
	handler := rankprivacy.NewHandler(rankprivacy.NewVisibility(rankprivacy.NewRepository(a.db), a.rankListeners))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		rankprivacy.Routes(api, handler, a.authMiddleware)
	})
}
