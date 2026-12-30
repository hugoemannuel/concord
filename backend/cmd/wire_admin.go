package main

import (
	"gin-quickstart/backend/internal/admin"
	"gin-quickstart/backend/internal/alert"
	"gin-quickstart/backend/internal/auth"
	"gin-quickstart/backend/internal/badge"
	"gin-quickstart/backend/internal/call"
	"gin-quickstart/backend/internal/moderacao"
	"gin-quickstart/backend/internal/platform/websocket"
	"gin-quickstart/backend/internal/server"

	"github.com/gin-gonic/gin"
)

// wireAdmin: o painel do time em /admin (docs/adr/0097-painel-do-time-em-admin.md).
// Só o time tech (TECH_TEAM_USER_IDS) entra. Lê pelo próprio modelo de leitura
// e manda cada ação ao dono: e-mail (user), sessões, suspensão e senha
// provisória (auth), badge Fundador (badge), frase do digitando (typingstyle). Tudo que o time faz fica em admin_audit_log.
func (a *app) wireAdmin() {
	team := admin.NewTeam(envList("TECH_TEAM_USER_IDS"))
	live := adminLive{hub: a.hub.Hub, calls: a.callService}
	users := admin.NewUsersRepository(a.db)
	serversRepo := admin.NewServersRepository(a.db)
	auditLog := admin.NewAuditLog(a.db)
	owners := admin.ActionOwners{
		Emails:          a.userService,
		Sessions:        a.authService,
		Suspensions:     a.authService,
		Founders:        badge.NewFounderGrants(a.db),
		Moderators:      moderacao.NewModerators(moderacao.NewRepository(a.db), a.hub),
		Passwords:       auth.NewPasswords(a.userService, a.authService),
		TypingPhrases:   a.typingService,
		Castigos:        a.castigoService,
		AccountEdits:    a.accountService,
		DisplayNames:    a.profileService,
		ProfileCleaners: a.profileHandler,
	}
	if a.emailService != nil {
		owners.EmailVerifier = a.emailService
	}
	serverOwners := admin.ServerActionOwners{
		Servers:     a.serverService,
		Ownership:   server.NewOwnershipService(a.serverRepository, a.hub),
		Profiles:    a.serverProfileService,
		InviteLinks: a.inviteLinkService,
		Media:       a.profileHandler,
	}
	handler := admin.NewHandler(
		admin.NewDashboard(admin.NewOverviewRepository(a.db), live, alert.BuildVersion()),
		admin.NewAccounts(users, live, team, badge.TierLabel),
		admin.NewActions(users, owners, auditLog, team),
		admin.NewServerActions(serversRepo, serverOwners, auditLog),
		serversRepo,
		admin.NewAuditRepository(a.db),
	)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		admin.Routes(api, handler, a.authMiddleware, team)
	})
}

// adminLive: o que só existe em memória, para a visão geral e o detalhe.
type adminLive struct {
	hub   *websocket.Hub
	calls *call.Service
}

func (l adminLive) OnlineCount() int            { return len(l.hub.OnlineUserIDs()) }
func (l adminLive) IsOnline(userID string) bool { return l.hub.IsOnline(userID) }
func (l adminLive) CallCounts() admin.CallCounts {
	snaps := l.calls.CallSnapshots()
	participants := make([][]string, len(snaps))
	for i, s := range snaps {
		participants[i] = s.Participants
	}
	return admin.CountCalls(participants)
}
