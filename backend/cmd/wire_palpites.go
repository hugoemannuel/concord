package main

import (
	"gin-quickstart/backend/internal/creditos"
	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/previa"

	"github.com/gin-gonic/gin"
)

// wirePalpites: palpites por pontos nas lives (internal/palpite, ADR 0081 e
// 0086). Lê a call pelo call.Service (participantes, quem transmite, quem
// modera, fotos das calls). Os pontos são os comprados: o palpite move o
// saldo pela carteira do creditos (creditos.Wallet, o razão único), sem
// conhecer pagamento nenhum. Os 1.000 pontos iniciais vão só para o time da
// Salinha (TECH_TEAM_USER_IDS), uma vez. resolvers: o Resolver de cada modo
// automático (wireRiot); sem o do modo, ele fica desligado.
// As rotas usam o memberOrGuest da call: o visitante vê os palpites e ouve
// o motivo ao tentar palpitar. Com "palpites" em PREVIA_DO_TIME, só o
// time vê e usa (previa.go).
func (a *app) wirePalpites(resolvers map[palpite.Mode]palpite.Resolver) {
	service := palpite.NewService(palpite.NewRepository(a.db, creditos.NewWallet(a.db)), a.callService, a.hub, palpite.Options{
		Resolvers:       resolvers,
		InitialGrantIDs: envList("TECH_TEAM_USER_IDS"),
		Visible:         a.preview().Visible(previa.Palpites),
	})
	go service.Run(a.ctx)
	handler := palpite.NewHandler(service)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		palpite.Routes(api, handler, a.memberOrGuest)
	})
}
