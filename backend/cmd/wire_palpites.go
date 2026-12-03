package main

import (
	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/previa"

	"github.com/gin-gonic/gin"
)

// wirePalpites: palpites por pontos nas lives (internal/palpite, ADR 0081).
// Lê a call pelo call.Service (participantes, quem transmite, quem modera,
// fotos das calls). Os 1.000 pontos iniciais vão só para o time da
// Salinha (TECH_TEAM_USER_IDS); o resto começa com 0 até o jeito de ganhar
// pontos ser definido. resolver nil (sem RIOT_API_KEY) desliga o modo LoL.
// As rotas usam o memberOrGuest da call: o visitante vê os palpites e ouve
// o motivo ao tentar palpitar. Com "palpites" em PREVIA_DO_TIME, só o
// time vê e usa (previa.go).
func (a *app) wirePalpites(resolver palpite.Resolver) {
	service := palpite.NewService(palpite.NewRepository(a.db), a.callService, a.hub, palpite.Options{
		Resolver:        resolver,
		InitialGrantIDs: envList("TECH_TEAM_USER_IDS"),
		Visible:         a.preview().Visible(previa.Palpites),
	})
	go service.Run(a.ctx)
	handler := palpite.NewHandler(service)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		palpite.Routes(api, handler, a.memberOrGuest)
	})
}
