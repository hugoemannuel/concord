package main

import (
	"context"

	"gin-quickstart/backend/internal/badge"
	"gin-quickstart/backend/internal/retrospectiva"

	"github.com/gin-gonic/gin"
)

// ownBadges adapta o badge.Service para a retrospectiva: a pessoa vendo os
// próprios badges, com o dia de cada um.
type ownBadges struct{ service *badge.Service }

func (o ownBadges) Own(ctx context.Context, userID string) ([]badge.Badge, error) {
	resp, err := o.service.Badges(ctx, userID, userID)
	list, _ := resp.Badges.([]badge.Badge)
	return list, err
}

// wireRetrospectiva: a história do ano de cada pessoa (docs/adr/0125). O
// Freezer guarda os contadores na virada do ano.
func (a *app) wireRetrospectiva(badges *badge.Service) {
	repository := retrospectiva.NewRepository(a.db)
	go retrospectiva.NewFreezer(repository).Run(a.ctx)
	service := retrospectiva.NewService(repository, ownBadges{badges}, a.permissionService, envList("TECH_TEAM_USER_IDS"))
	handler := retrospectiva.NewHandler(service)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		retrospectiva.Routes(api, handler, a.memberOrGuest)
	})
}
