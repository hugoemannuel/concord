package main

import (
	"log"
	"path/filepath"

	"gin-quickstart/backend/internal/natal"
	"gin-quickstart/backend/internal/sticker"
	"gin-quickstart/backend/internal/stickerpack"

	"github.com/gin-gonic/gin"
)

// wireStickers: figurinhas dos servidores e os pacotes do app (ADR 0124).
// Devolve os pacotes para a regra de envio (wireExpressions).
func (a *app) wireStickers() *stickerpack.Packs {
	uploads := mustStore(filepath.Join(a.uploadsDir, "stickers"), "stickers uploads dir")
	repository := sticker.NewRepository(a.db)
	handler := sticker.NewHandler(repository, uploads, a.uploadSpace, a.permissionService, a.permissionService, a.hub)
	handler.SetAudit(a.audit)

	packs := stickerpack.New(map[string]stickerpack.Season{stickerpack.Natal: natal.InSeason}, nil)
	// Sem as linhas só o envio do pacote falha: não vale derrubar o servidor.
	if err := stickerpack.NewRepository(a.db).Seed(a.ctx, packs); err != nil {
		log.Printf("[stickerpack] %v", err)
	}
	files := sticker.NewFileHandler(repository, uploads, a.permissionService, a.authService, packs)

	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		sticker.Routes(api, handler, a.authMiddleware)
		sticker.FileRoutes(api, files)
		stickerpack.Routes(api, stickerpack.NewHandler(packs), a.authMiddleware)
	})
	return packs
}
