package main

import (
	"gin-quickstart/backend/internal/plugin"

	"github.com/gin-gonic/gin"
)

// wirePlugins: catálogo de plugins da comunidade, instalação por servidor e
// escolha de cada membro. O time que aprova vem de TECH_TEAM_USER_IDS.
func (a *app) wirePlugins() {
	repository := plugin.NewRepository(a.db)
	team := plugin.NewTeam(envList("TECH_TEAM_USER_IDS"))
	handler := plugin.NewHandler(plugin.Services{
		Catalog:   plugin.NewCatalog(repository, team),
		Authoring: plugin.NewAuthoring(repository, a.hub, team),
		Reviews:   plugin.NewReviews(repository, a.hub, team),
		Reports:   plugin.NewReports(repository, team),
		Installs:  plugin.NewInstalls(repository, a.permissionService, a.hub),
		Storage:   plugin.NewStorage(repository, a.permissionService, a.hub),
		Pages:     plugin.NewPages(repository, plugin.NewPreviews()),
	})

	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		plugin.Routes(api, handler, a.authMiddleware, a.requireVerified)
	})
}
