package main

import (
	"log"
	"os"

	"gin-quickstart/backend/internal/admin"
	"gin-quickstart/backend/internal/comunicado"
	"gin-quickstart/backend/internal/message"

	"github.com/gin-gonic/gin"
)

// wireComunicados: DM do Salinha Bot a todas as contas, ou a algumas. O
// caminho principal é a aba do painel do time (/api/admin/comunicados, ADR
// 0098), com a sessão de quem é do TECH_TEAM_USER_IDS; o plano B é pedir de
// dentro da VPS (POST /internal/comunicados, ADR 0096), que só existe com
// COMUNICADO_TOKEN. Os dois passam pelo mesmo serviço: um envio por vez e o
// mesmo histórico.
func (a *app) wireComunicados() {
	salinhaBot := salinhaBotNotifier{conversations: a.conversationService, messages: a.messageService}
	repo := comunicado.NewRepository(a.db)
	// a.ctx fecha no SIGTERM: o envio em andamento para e devolve quem faltou
	// enquanto o desligamento ainda espera os pedidos abertos.
	service := comunicado.NewService(repo, salinhaBot, message.MaxMessageLength).
		WithJournal(repo).WithDirectory(repo).WithAudit(admin.NewAuditLog(a.db)).StopOn(a.ctx.Done())
	panel := comunicado.NewAdminHandler(service)
	requireTeam := admin.RequireTeam(admin.NewTeam(envList("TECH_TEAM_USER_IDS")))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		comunicado.AdminRoutes(api, panel, a.authMiddleware, requireTeam)
	})

	token, err := comunicado.ParseToken(os.Getenv("COMUNICADO_TOKEN"))
	if err != nil {
		log.Printf("[comunicado] rota interna desligada: %v (mínimo de %d caracteres)", err, comunicado.MinTokenLength)
	}
	if token == "" {
		return
	}
	handler := comunicado.NewHandler(service, token)
	a.route(func(router *gin.Engine, _ *gin.RouterGroup) { comunicado.Routes(router, handler) })
}
