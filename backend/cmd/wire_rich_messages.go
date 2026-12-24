package main

import (
	"path/filepath"

	"gin-quickstart/backend/internal/externalimage"
	"gin-quickstart/backend/internal/linkpreview"
	"gin-quickstart/backend/internal/message"

	"github.com/gin-gonic/gin"
)

// wireRichMessages: embeds, botões e autoria das mensagens de bot e webhook, e a
// cópia no servidor das imagens de fora delas (numa subpasta de UPLOADS_DIR, que
// a limpeza dos anexos não varre). Depende do messageService, do roomAccess e do
// uploadSpace; deixa o richSender para o webhook, os comandos e o motor sem código.
func (a *app) wireRichMessages(repository *message.Repository) {
	images := externalimage.New(externalimage.Deps{
		Index:    externalimage.NewRepository(a.db),
		Fetch:    linkpreview.NewSafeClient(),
		Files:    mustStore(filepath.Join(a.uploadsDir, "external-images"), "external images dir"),
		Space:    a.uploadSpace,
		MaxTotal: envMegabytes("EXTERNAL_IMAGES_MAX_MB", 2048),
	})
	go images.Run(a.ctx)
	a.externalImages = images
	a.messageService.SetRichMessages(images, repository)
	rooms := message.NewForwardRooms(a.roomAccess, a.permissionService, a.permissionService)
	a.richSender = message.NewRichSender(a.messageService, rooms, images)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		externalimage.Routes(api, images)
	})
}
