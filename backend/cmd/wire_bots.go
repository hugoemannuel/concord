package main

import (
	"context"

	"gin-quickstart/backend/internal/accountdeletion"
	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/relationship"
	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
)

// wireBots: os bots da comunidade, a vitrine e a instalação nos servidores.
func (a *app) wireBots() {
	repository := botapp.NewRepository(a.db)
	a.bots = botapp.NewService(botapp.Deps{
		Store: repository, Tokens: a.apiCredentials, Users: a.userService, Eraser: a.accountDeletion, Access: a.botAccess,
		Profiles: user.NewProfileService(a.userRepository, a.hub, relationship.NewRepository(a.db)),
		Team:     envList("TECH_TEAM_USER_IDS"),
	})
	installer := botapp.NewInstaller(botapp.InstallDeps{
		Bots: a.bots, Store: repository, Perms: a.permissionService, Members: a.serverService, Remover: a.moderationService,
		Roles: a.roleRepository, Events: a.hub, Audit: a.audit,
	})
	// O bot sem código começa a rodar quando entra no primeiro servidor.
	installer.OnInstalled(func(botID string) { a.botRules.Installed(botID) })
	// Expulso, banido ou saiu: o cargo do bot sai junto.
	a.moderationService.OnRemoved(installer.MemberRemoved)
	// O bot não vira "Maestro" pelo apelido.
	a.nicknameService.SetNameCheck(a.bots.CheckNickname)
	// Suspender o dono para os bots dele na hora.
	a.authService.OnSessionsRevoked(func(userID string) { a.bots.OwnerRevoked(context.Background(), userID) })
	// Excluiu a conta: os bots dela saem junto (e, no boot, os que sobraram: wireBotEvents).
	a.accountDeletion.OnDeleted(func(userID string, _ *accountdeletion.Erasure) { a.bots.AccountDeleted(context.Background(), userID) })

	handler := botapp.NewHandler(a.bots, botapp.NewListings(a.bots, repository), installer, a.profileHandler)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		botapp.Routes(api, handler, a.authMiddleware, a.requireVerified)
	})
}
