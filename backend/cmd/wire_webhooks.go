package main

import (
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/webhook"

	"github.com/gin-gonic/gin"
)

// wireWebhooks: o endereço por canal que escreve sem login. Depende do richSender e
// das imagens de fora (wireRichMessages) e do perfil (a foto do webhook).
func (a *app) wireWebhooks() {
	repository := webhook.NewRepository(a.db)
	deps := webhook.Deps{Store: repository, Channels: a.channelService, Perms: a.permissionService, Audit: a.audit}
	uploads := mustStore(a.uploadsDir, "uploads dir")
	intake := webhook.Intake{
		Files:  message.NewAttachmentIntake(message.MessageRepository(a.db), uploads),
		Images: a.externalImages,
		Space:  a.uploadSpace,
	}
	manage := webhook.NewHandler(webhook.NewService(deps), a.profileHandler)
	use := webhook.NewUseHandler(webhook.NewUser(deps, a.richSender), intake)
	go webhook.RunJanitor(a.ctx, repository, a.profileHandler)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		webhook.Routes(api, manage, a.authMiddleware)
		webhook.UseRoutes(api, use)
	})
}
