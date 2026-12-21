package main

import (
	"context"

	"gin-quickstart/backend/internal/boasvindas"

	"github.com/gin-gonic/gin"
)

// wireBoasVindas: a apresentação de quem entra no servidor (ADR 0119). A trava das
// regras vive no permissionService; daqui saem a entrada de cada pessoa e o aviso,
// por DM do Salinha Bot, a quem foi barrado num app que não conhece a tela.
func (a *app) wireBoasVindas() {
	repo := boasvindas.NewRepository(a.db, a.permissionService)
	service := boasvindas.NewService(repo, a.permissionService, a.hub)
	service.SetAudit(a.audit)
	service.SetWarner(
		salinhaBotNotifier{conversations: a.conversationService, messages: a.messageService},
		serverNames{a},
		envOr("APP_URL", "http://localhost:5173"),
	)
	a.serverService.SetJoinStep(repo.Joined)
	a.permissionService.OnRulesRefused(service.RulesRefused)
	handler := boasvindas.NewHandler(service, a.permissionService)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		boasvindas.Routes(api, handler, a.authMiddleware)
	})
}

// serverNames dá o nome do servidor pelo serviço dele.
type serverNames struct{ a *app }

func (n serverNames) ServerName(ctx context.Context, serverID string) (string, error) {
	srv, err := n.a.serverService.FindByID(ctx, serverID)
	if err != nil {
		return "", err
	}
	return srv.Name, nil
}
