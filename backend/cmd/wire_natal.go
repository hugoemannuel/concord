package main

import (
	"math/rand/v2"

	"gin-quickstart/backend/internal/badge"
	"gin-quickstart/backend/internal/natal"

	"github.com/gin-gonic/gin"
)

// wireNatal: presentes de Natal (internal/natal). O servidor sorteia as levas
// e soma os pegos no badge Presentes de Natal (o desbloqueio sai pelo aviso
// de badge). Devolve o serviço para o bônus de XP do dia 25/12 (level).
func (a *app) wireNatal(badges *badge.Service) *natal.Service {
	service := natal.NewService(badges, badge.BadgeRepository(a.db), rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64())))
	handler := natal.NewHandler(service)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		natal.Routes(api, handler, a.memberOrGuest)
	})
	return service
}
